# Compared to neverthrow and better-result

One sign-up handler, written the way each library's README teaches. It reads a JSON body, validates it with the same Zod schema, inserts the user and answers with a status. A duplicate email is an expected failure; a bug inside `insertUser` must stay an exception.

Checked with tryck 0.2.0, neverthrow 8.2.0 and better-result 3.0.1: the three run the same five requests and give the same statuses. This page is compiled in CI. If a version below is not how you would write it, open an issue.

## tryck

```ts
import { attempt, gen, match, parse, taggedError, when } from 'tryck'

class InvalidJson extends taggedError('InvalidJson') {}
class EmailTaken extends taggedError('EmailTaken') {}

const taken = when(DbError, failure => failure.code === 'unique')

const signUp = (body: string) =>
  gen(async function* () {
    const json = yield* attempt(
      () => JSON.parse(body),
      [SyntaxError, InvalidJson]
    )
    const fields = yield* parse(Signup, json)
    return yield* await attempt(
      () => db.insertUser(fields),
      [taken, EmailTaken]
    )
  })

const status = (body: string) =>
  match(signUp(body), {
    ok: () => 201,
    InvalidJson: () => 400,
    ValidationError: () => 422,
    EmailTaken: () => 409
  })
```

## neverthrow

```ts
import { Result, ResultAsync, err, ok } from 'neverthrow'

import type { z } from 'zod'

type SignupError =
  | { type: 'InvalidJson' }
  | { type: 'Invalid'; issues: z.core.$ZodIssue[] }
  | { type: 'EmailTaken' }

const parseJson = Result.fromThrowable(
  (body: string): unknown => JSON.parse(body),
  (cause): SignupError => {
    if (cause instanceof SyntaxError) return { type: 'InvalidJson' }
    throw cause
  }
)

const validate = (
  json: unknown
): Result<z.infer<typeof Signup>, SignupError> => {
  const parsed = Signup.safeParse(json)
  return parsed.success
    ? ok(parsed.data)
    : err({ type: 'Invalid', issues: parsed.error.issues })
}

const insert = (fields: z.infer<typeof Signup>) =>
  ResultAsync.fromPromise(db.insertUser(fields), (cause): SignupError => {
    if (cause instanceof DbError && cause.code === 'unique')
      return { type: 'EmailTaken' }
    throw cause
  })

const signUp = (body: string) =>
  parseJson(body).andThen(validate).asyncAndThen(insert)

const status = (body: string) =>
  signUp(body).match(
    () => 201,
    error => {
      switch (error.type) {
        case 'InvalidJson':
          return 400
        case 'Invalid':
          return 422
        case 'EmailTaken':
          return 409
      }
    }
  )
```

## better-result

```ts
import { Result, TaggedError, matchError } from 'better-result'

import type { z } from 'zod'

class InvalidJson extends TaggedError('InvalidJson')<{ message: string }> {}
class Invalid extends TaggedError('Invalid')<{
  message: string
  issues: z.core.$ZodIssue[]
}> {}
class EmailTaken extends TaggedError('EmailTaken')<{ message: string }> {}

const signUp = (body: string) =>
  Result.gen(async function* () {
    const json = yield* Result.try({
      try: (): unknown => JSON.parse(body),
      catch: cause => {
        if (cause instanceof SyntaxError)
          return new InvalidJson({ message: 'invalid JSON' })
        throw cause
      }
    })
    const parsed = Signup.safeParse(json)
    const fields = yield* parsed.success
      ? Result.ok(parsed.data)
      : Result.err(
          new Invalid({ message: 'invalid', issues: parsed.error.issues })
        )
    const user = yield* Result.await(
      Result.tryPromise({
        try: () => db.insertUser(fields),
        catch: cause => {
          if (cause instanceof DbError && cause.code === 'unique') {
            return new EmailTaken({ message: 'taken' })
          }
          throw cause
        }
      })
    )
    return Result.ok(user)
  })

const status = async (body: string) =>
  (await signUp(body)).match({
    ok: () => 201,
    err: error =>
      matchError(error, {
        InvalidJson: () => 400,
        Invalid: () => 422,
        EmailTaken: () => 409
      })
  })
```

## What differs

|  | tryck | neverthrow | better-result |
| --- | --- | --- | --- |
| Lines, without imports | 22 | 41 | 45 |
| Catching only one error class | name it: `attempt(fn, SyntaxError)` | rethrow in the error mapper | rethrow in `catch` |
| A bug in `insertUser` | throws the `TypeError` | throws the `TypeError` | throws a `Panic` wrapping the `TypeError` |
| Validating with Zod | `parse(Signup, json)` | `safeParse` and a branch | `safeParse` and a branch |
| Async steps | `yield* await` | `asyncAndThen` | `yield* Result.await(...)` |
| Tagged errors | `taggedError` | none, use unions | `TaggedError` |

## When a handler is missing

Remove the `EmailTaken` case from each version:

- **tryck** fails to compile and names the tag: `Property 'EmailTaken' is missing`.
- **neverthrow** compiles. The `switch` falls through and the status is `undefined` at runtime, unless the function has a declared return type.
- **better-result** fails to compile and names the tag: `Property 'EmailTaken' is missing`.

tryck and better-result point at the missing case; neverthrow needs a declared return type to notice it.
