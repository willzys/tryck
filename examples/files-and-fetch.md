# Files and fetch

Node and the browser report failures with plain `Error` classes. Name the ones you expect once, and use your own errors everywhere else.

## A file that may not exist

```ts
import { readFile } from 'node:fs/promises'

import { attempt, gen, ok, recover, taggedError, when } from 'tryck'

class FileMissing extends taggedError('FileMissing') {}
class InvalidJson extends taggedError('InvalidJson') {}

const missing = when(
  Error,
  failure => 'code' in failure && failure.code === 'ENOENT'
)

const readJson = (path: string) =>
  gen(async function* () {
    const source = yield* await attempt(
      () => readFile(path, 'utf8'),
      [missing, FileMissing]
    )
    return yield* attempt(() => JSON.parse(source), [SyntaxError, InvalidJson])
  })

const readSettings = (path: string) =>
  recover(readJson(path), { FileMissing: () => ok({}) })
// Promise<Result<any, InvalidJson>>: pass the value through parse to type it
```

A missing file gives the defaults. A file with a typo in it is still an error, so nobody runs on defaults without knowing. A file you may not read is neither: it throws.

## A request that may fail

```ts
import { attempt, err, gen, taggedError, when } from 'tryck'

class Offline extends taggedError('Offline') {}
class TimedOut extends taggedError('TimedOut') {}
class BadStatus extends taggedError('BadStatus')<{ status: number }> {}
class InvalidJson extends taggedError('InvalidJson') {}

const timeout = when(DOMException, failure => failure.name === 'TimeoutError')

const getJson = (url: string, ms = 5000) =>
  gen(async function* () {
    const response = yield* await attempt(
      () => fetch(url, { signal: AbortSignal.timeout(ms) }),
      [timeout, TimedOut],
      [TypeError, Offline]
    )
    if (!response.ok) {
      return yield* err(new BadStatus({ status: response.status }))
    }
    return yield* await attempt(
      (): Promise<unknown> => response.json(),
      [timeout, TimedOut],
      [SyntaxError, InvalidJson]
    )
  })
// Promise<Result<unknown, Offline | TimedOut | BadStatus | InvalidJson>>
```

- **`TypeError` around `fetch` alone.** `fetch` reports a network failure as a `TypeError`, which is also what a bug throws. Keep the callback down to the bare call, and read the response in a second step, so a typo is not reported as `Offline`.
- **An invalid URL is a `TypeError` too.** Build the URL before the `attempt` when it comes from outside.
- **A 404 is not an exception.** `fetch` resolves for every status, so check `response.ok` yourself.
- **The timeout covers the body.** The signal can also fire while the body is being read, so both steps translate it.
