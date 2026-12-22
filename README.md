<p align="center">
  <img src=".github/banner.png" alt="tryck" width="640">
</p>

The trick to never writing `try/catch` again.

Typed results, `yield*` as Rust's `?`, and defects that stay exceptions. Under 2.5 kB minified and gzipped, zero dependencies.

```sh
bun add tryck
```

ESM only. Requires TypeScript 5.0 or newer and an ES2022 runtime. Tested on Node 22+ and Bun.

## Quick start

Learn it in four steps; each one is useful on its own. To practice, fix the [exercises](learn/README.md): eight short files that the compiler and tests check for you.

### 1. Return a result

```ts
import { err, ok } from 'tryck'

const parsePort = (input: string) => {
  const port = Number(input)
  return Number.isInteger(port) ? ok(port) : err('not a number')
}

const port = parsePort('8080')

if (port.ok) {
  port.value // 8080
} else {
  port.error // 'not a number'
}
```

A function that can fail returns `ok(value)` or `err(error)` instead of throwing. The caller gets plain data, `{ ok: true, value }` or `{ ok: false, error }`, and TypeScript does not let it read `value` before checking `ok`. The next steps are shorter ways to write that check.

### 2. Replace a `try/catch`

```ts
import { attempt, match } from 'tryck'

const config = attempt(() => JSON.parse(text), SyntaxError)

const settings = match(config, {
  ok: value => value,
  err: () => defaults
})
```

`attempt` runs the function and returns a result, and `match` turns it into a value. Only `SyntaxError` is caught: any other error, such as a bug in your own code, still throws and reaches your error tracker instead of silently becoming `defaults`.

### 3. Chain steps that can fail

```ts
import { gen } from 'tryck'

const loadAccount = (id: string) =>
  gen(async function* loadUserAndPlan() {
    const user = yield* await findUser(id)
    const plan = yield* await findPlan(user.planId)
    return { plan, user }
  }) // Promise<Result<{ plan: Plan; user: User }, NotFound>>
```

`yield*` gives back the value of an `Ok` or stops at the first `Err`, like Rust's `?`. No `if` after each step, and the errors of every step end up in the type.

### 4. Name your errors

```ts
import { err, gen, match, taggedError } from 'tryck'

class NotFound extends taggedError('NotFound')<{ id: string }> {}
class Banned extends taggedError('Banned') {}

const findActiveUser = (id: string) =>
  gen(async function* findActive() {
    const user = yield* await findUser(id)
    if (user.banned) return yield* err(new Banned())
    return user
  })

const status = await match(findActiveUser(id), {
  ok: () => 200,
  NotFound: () => 404,
  Banned: () => 403
})
```

`match` needs a handler for every error. Add a new one to `findActiveUser` and this code stops compiling until it has a status.

## Common mistakes

- **A result nobody reads.** `deleteTicket(id)` with no `await` and no use of its return value drops the `Err`, and the caller carries on as if it succeeded. [eslint-plugin-tryck](packages/eslint-plugin-tryck) reports it, and the mistakes below marked Lint; discard a result on purpose with `void`.
- **`yield` instead of `yield*`.** Only `yield*` unwraps a result; a plain `yield` is a type error. Lint: `tryck/require-yield-star`.
- **A missing `await`.** In an `async function*`, write `yield* await findUser(id)`: `yield*` cannot take a promise. Lint: `tryck/require-await-in-async-gen`.
- **`yield*` inside a callback.** `map` and `forEach` take ordinary functions, so the compiler reports `Cannot find name 'yield'`. Use `for (const id of ids)` to go one at a time, or `yield* await all(ids.map(findUser))` to run them together.
- **`this` inside `gen`.** A `function*` has its own `this`. In a method, read what you need before it: `const { db } = this`.
- **A floating promise in `gen`.** A call you neither `await` nor `yield*` runs on its own, and its rejection reaches nobody. Await it, or collect it with `all`. Lint: `tryck/no-floating-in-gen`.
- **Promises started too early.** `const user = findUser(id)` followed by another `await` leaves `user` unobserved: if it rejects meanwhile, nothing is listening. Start the promises inside the `all` call.
- **Throwing from a callback.** `attempt` catches what `fn` throws while it runs. A throw inside `setTimeout` or an event handler happens later, outside it: wrap the callback itself.
- **A function that is sometimes async.** A cache that returns a value on a hit and a promise on a miss gives `attempt` both, and the type becomes a union. Make `fn` `async`.
- **A guard without `return`.** `if (!user) yield* err(e)` does not narrow `user`; write `return yield* err(e)`. Lint: `tryck/return-yield-err`.
- **Mixing native and tagged errors.** `SyntaxError` adds nothing to `Error`, so a union with tagged errors collapses into `Error`. Translate it first: `[SyntaxError, InvalidJson]`.
- **`yield*` on a result from JSON.** `yield*` needs an iterator, so rebuild it first: `yield* revive(r, { NotFound })`. Every other function takes plain results as they are.
- **Catching `TypeError`.** It is what a typo or a lost `this` throws; catching it turns bugs into expected failures. Lint: `tryck/no-broad-catch`.
- **A result as a condition.** `if (await deleteTicket(id))` always holds, since an `Err` is an object too. Check `.ok`. Lint: `tryck/no-result-in-condition`.
- **An `Err` returned from a transaction.** The library only rolls back when the callback throws, so the `Err` commits. Use `unwrap` inside it, as in [docs/interop.md](docs/interop.md). Lint: `tryck/no-result-in-transaction`.
- **A field called `name`.** `_tag`, `name`, `stack` and `toJSON` belong to `taggedError`. Pick another name, such as `flag` in `FlagUnknown({ flag })`.
- **A pair to catch two classes.** `[SyntaxError, RangeError]` means "turn the first into the second". To catch both, pass them apart: `attempt(fn, SyntaxError, RangeError)`.
- **Required fields on a translated error.** In `[Caught, Into]`, `Into` receives only `{ cause }`. Make its other fields optional, or catch the class alone and build the error with `mapErr`.
- **Sending errors to a worker.** `structuredClone` and `postMessage` drop `_tag` and the fields, so `match` falls to `err`. Send `JSON.stringify(result)` and rebuild it with `revive`.
- **Secrets in fields.** Every field goes into the error's JSON, and from there into your logs. Keep passwords and tokens out of fields, or redact them in a `toJSON` override.

## API

Every function that takes a `Result` also takes a `Promise` of one.

| Function | Does |
| --- | --- |
| `ok(value)`, `err(error)` | Build a result |
| `attempt(fn, ...catches)` | Run `fn`, turning the listed errors into an `Err` |
| `safe(fn, ...catches)` | Wrap a function once with `attempt` |
| `when(Class, test)` | Catch a class only when a check passes |
| `parse(schema, input)` | Validate input with any Standard Schema |
| `revive(sent, classes)` | Rebuild a result that came from JSON |
| `gen(function* name() {})` | Chain results with `yield*` |
| `all(results)` | Collect several results into one |
| `mapErr(result, fn)` | Translate an error |
| `recover(result, handlers)` | Handle errors by tag and drop them from the type |
| `match(result, handlers)` | Turn a result into a value, handling every error |
| `unwrap(result)` | Get the value or throw the error |
| `taggedError(tag)` | Define an error class with a `_tag` |

Every function with examples: [docs/api.md](docs/api.md). With Drizzle, Elysia, Better Auth and other libraries: [docs/interop.md](docs/interop.md).

## Examples

- [A simple example](examples/basic.md): parse, look up and answer.
- [From try/catch](examples/from-try-catch.md): the same code, before and after.
- [An HTTP handler](examples/http-handler.md): validate a request, map every error to a status, and report every invalid field at once.
- [Files and fetch](examples/files-and-fetch.md): a file that may not exist, and a request that may fail.
- [Database errors](examples/database.md): catch only the failures you expect, and keep transactions clean on every exit path.
- [Timeouts and retries](examples/timeouts-and-retries.md): cancel a slow call, and retry only what is safe to retry.

## Design

- **Defects are not errors.** Only the classes you name are caught, so bugs keep their stack trace.
- **Eager, with no runtime.** `gen` runs when called. Retries, cancellation and dependency injection belong to an effect system such as [Effect].
- **Functions, not methods.** Results are plain data, so bundles ship only what they import, and every function takes a result that came from JSON or another copy of tryck.
- **Sync or async, never a union.** `function*` gives a `Result`, `async function*` a `Promise` of one. `attempt` follows the type of `fn` the same way, and falls back to a union only when that type is `unknown`.

## Compared to

|  | tryck | [neverthrow] | [better-result] | [typescript-result] | [Effect] |
| --- | --- | --- | --- | --- | --- |
| Generator composition | `gen` | `safeTry` | `Result.gen` | `Result.gen` | `Effect.gen` |
| What `try` catches | named classes | everything | everything | everything | everything |
| Async results | `Promise<Result>` | `ResultAsync` | `*Async` functions | `AsyncResult` | `Effect` |
| Method chaining | no | yes | yes | yes | pipe |
| Tagged errors | yes | no | yes | no | yes |
| Scope | Result | Result | Result | Result | runtime |

The same handler written with tryck, neverthrow and better-result: [docs/comparison.md](docs/comparison.md).

## License

Apache-2.0

[neverthrow]: https://github.com/supermacro/neverthrow
[better-result]: https://github.com/dmmulroy/better-result
[typescript-result]: https://github.com/everweij/typescript-result
[Effect]: https://effect.website
