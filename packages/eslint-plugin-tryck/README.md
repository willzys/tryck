# eslint-plugin-tryck

A thrown error that nobody catches reaches the framework's error handler and becomes a logged 500. A `Result` that nobody reads disappears: `deleteTicket(id)` with no `await` and no use of its return value drops the `Err`, and the request answers success. This plugin reports that, and the other mistakes of the README that can be found without running the code.

```sh
bun add -d eslint-plugin-tryck eslint @typescript-eslint/parser typescript
```

```js
// eslint.config.js
import parser from '@typescript-eslint/parser'
import tryck from 'eslint-plugin-tryck'

export default [
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    languageOptions: { parser, parserOptions: { projectService: true } },
    ...tryck.configs.recommended
  }
]
```

## With oxlint or Ultracite, and no ESLint

oxlint loads ESLint plugins through `jsPlugins`, but hands them no type information. Each rule is covered another way:

| Rule | Without ESLint |
| --- | --- |
| `require-yield-star` | oxlint, through `jsPlugins` |
| `return-yield-err` | oxlint, through `jsPlugins` |
| `no-broad-catch` | oxlint, through `jsPlugins` |
| `must-use-result`, `no-result-in-condition`, `no-result-in-transaction` | `tryck-check`, in CI or a pre-push hook |
| `no-floating-in-gen` | oxlint's own `typescript/no-floating-promises`, with `--type-aware` |
| `require-await-in-async-gen` | `tsc`, which rejects `yield*` on a promise (TS2504) |

```sh
bun add -d eslint-plugin-tryck typescript oxlint-tsgolint
```

```json
{
  "jsPlugins": ["eslint-plugin-tryck"],
  "rules": {
    "tryck/require-yield-star": "error",
    "tryck/return-yield-err": "error",
    "tryck/no-broad-catch": "error",
    "typescript/no-floating-promises": "error"
  }
}
```

Run oxlint with `--type-aware` for `no-floating-promises`, and add `tryck-check` next to `tsc`:

```json
{
  "scripts": {
    "lint": "oxlint --type-aware && tryck-check"
  }
}
```

`tryck-check` reads `tsconfig.json`, or the file or directory given with `-p` or `--project`, follows its `references`, type-checks each project once and lists what those three rules find, with the same messages. It covers the files those tsconfigs include, and nothing else. It exits with 1 when it finds one and 2 when it cannot read the project. It does not report type errors, so run it after `tsc`. Leave the rules that need types out of `jsPlugins`: without types they stop with an error.

Both the ESLint rules and `tryck-check` read types through the JavaScript API of TypeScript, which TypeScript 7 does not have. On a project built with TypeScript 7, keep TypeScript 5 or 6 installed for them.

## must-use-result

Reports a statement whose value is a `Result`, or a promise of one:

```ts
deleteTicket(id) // reported: the Err vanishes
await deleteTicket(id) // reported: awaited, then dropped
mapErr(deleteTicket(id), log) // reported: mapErr returns the result
await Promise.all(ids.map(deleteTicket)) // reported: every Err in the array vanishes
await Promise.allSettled(ids.map(deleteTicket)) // reported: settled, but still unread
deleteTicket(id).then(() => refresh()) // reported: refresh runs after an Err too
service?.deleteTicket(id) // reported: undefined carries no Err, the result does
ids.forEach(id => deleteTicket(id)) // reported: forEach ignores what it gets back
setTimeout(() => deleteTicket(id), 1000) // reported, as is onClick={() => deleteTicket(id)}
```

A `then` on a promise kept in a variable is not reported, since the result can be read elsewhere.

A result counts by shape, not by name: `{ ok: true, value }` or `{ ok: false, error }`. Aliases, results from another copy of tryck and hand-written result types are all reported.

Use the result: return it, `yield*` it, assign it, or handle it with `match`, `recover` or `unwrap`. To drop one on purpose, say so with `void`:

```ts
void warmCache() // dropped on purpose
```

The editor offers `void`, and `yield*` or `yield* await` inside `gen`, as suggestions.

## no-result-in-condition

Reports a result used as a condition. A result is an object, so the condition holds for an `Err` too, and TypeScript accepts it:

```ts
if (await deleteTicket(id)) notify() // reported: runs when the delete failed
const user = findCached(id) ?? guest // reported: never the guest
if ((await deleteTicket(id)).ok) notify() // fine
```

A result that may be `undefined`, such as `Result<User, NotFound> | undefined`, can be checked. Needs type information.

## no-result-in-transaction

Reports a transaction callback that returns a result. Drizzle, Prisma, Knex and Kysely roll back when the callback throws, and an `Err` does not throw, so half the work commits:

```ts
await db.transaction(async tx => transfer(tx, from, to)) // reported
await attempt(
  () => db.transaction(async tx => unwrap(await transfer(tx, from, to))),
  InsufficientFunds
) // fine: the error rolls back, and attempt turns it back into an Err
```

It looks at functions and methods called `transaction`, `$transaction`, `withTransaction`, `runTransaction`, `runInTransaction` and `transactional`, at `sql.begin`, and at `transaction().execute`. Name your own with `names`:

```js
rules: {
  'tryck/no-result-in-transaction': ['error', { names: ['inTx'] }]
}
```

For `tryck-check`, pass `--transaction inTx`, once for each name.

A helper typed to take a callback that returns a `Result` is not reported, since it can roll back on an `Err` itself. Needs type information.

## no-broad-catch

Reports `Error`, `TypeError` and `ReferenceError` in the catches of `attempt` and `safe`. `Error` catches everything, and the other two are what a typo throws, so a bug would come back as an expected failure. Name the class you expect, or narrow it with `when(Error, test)`.

`TypeError` is accepted around a callback that is only a call to `fetch` or `new URL`, which report a failed request and an invalid address with it.

## require-yield-star

Reports a plain `yield` inside a function passed to `gen`. Only `yield*` unwraps a result and stops at an `Err`; `gen` throws on a plain one. Offers `yield*` as a suggestion, since it changes what the line does.

## return-yield-err

Reports `yield* err(...)` as a statement, and fixes it to `return yield* err(...)`. Both stop `gen` at runtime, but only the `return` tells TypeScript that nothing after it runs, so `if (!user) yield* err(e)` leaves `user` possibly undefined below.

## require-await-in-async-gen

Reports `yield*` on a promise inside an `async function*` passed to `gen`, and fixes it to `yield* await`. Needs type information.

## no-floating-in-gen

Reports a promise inside `gen` that is neither awaited, yielded nor discarded with `void`: it runs on its own, and its rejection reaches nobody. Await it, or start it inside `all`. A promise of a result is left to `must-use-result`. Needs type information.

## Which functions count as gen and err

The rules follow the imports of `tryck`, so `import { gen as chain } from 'tryck'` and `import * as T from 'tryck'` are recognized, and a local function that happens to be called `gen` is not.
