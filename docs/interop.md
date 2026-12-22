# Using tryck with other libraries

Most libraries either throw, return a promise, or return their own `{ data, error }`. Four patterns cover them all. Each one was checked against the library named in it.

## A library that throws

Wrap the call in `attempt` and name the class. Query builders such as Drizzle's are thenables, not promises, and `attempt` awaits them like any promise.

When the useful detail sits on `cause`, such as the Postgres code inside a `DrizzleQueryError`, read it in a `when` check:

```ts
class EmailTaken extends taggedError('EmailTaken') {}

const pgCode = (error: Error) =>
  (error.cause as { readonly code?: string } | undefined)?.code

const unique = when(DrizzleQueryError, failure => pgCode(failure) === '23505')

const insert = (email: string) =>
  attempt(() => db.insertUser({ email }), [unique, EmailTaken])
// Promise<Result<User, EmailTaken>>
```

Other codes, a lost connection and bugs are not caught: they keep throwing.

## A callback that must throw to undo

Transactions in Drizzle, Prisma and Knex roll back when their callback throws. An `Err` does not throw, so returning it commits half the work; calling the library's own rollback throws its own error and loses yours. Use `unwrap` inside the callback: your tagged error rolls the transaction back and comes out of `attempt` intact.

```ts
const insertBoth = (first: string, second: string) =>
  attempt(
    () =>
      db.transaction(async tx =>
        unwrap(
          gen(async function* insertPair() {
            yield* await attempt(
              () => tx.insertUser({ email: first }),
              [unique, EmailTaken]
            )
            yield* await attempt(
              () => tx.insertUser({ email: second }),
              [unique, EmailTaken]
            )
            return 'inserted'
          })
        )
      ),
    EmailTaken
  )
// Promise<Result<string, EmailTaken>>
```

## A library that returns `{ data, error }`

The Better Auth client, Supabase and Elysia's Eden return their errors instead of throwing. A five-line adapter turns that shape into a result:

```ts
class AuthFailed extends taggedError('AuthFailed')<{
  code?: string
  status: number
}> {}

const signIn = async (email: string, password: string) => {
  const { data, error } = await authClient.signIn.email({ email, password })
  return error
    ? err(new AuthFailed({ code: error.code, status: error.status }))
    : ok(data)
}
// Promise<Result<Session, AuthFailed>>
```

Prefer `status` over `code` when you branch: error codes are free text and get renamed between versions.

## A framework that answers HTTP

In Elysia, Hono or Fastify, either fold the result in the route with `match`, so every error has a status at compile time:

```ts
app.get('/users/:id', ({ params, status }) =>
  match(findUser(params.id), {
    ok: user => user,
    NotFound: error => status(404, { message: `no user ${error.id}` })
  })
)
```

or `unwrap` in the route and map the tags once, in the framework's error hook:

```ts
app
  .onError(({ error, status }) => {
    if (error instanceof NotFound) return status(404)
  })
  .get('/raw/:id', ({ params }) => unwrap(findUser(params.id)))
```

`match` keeps the exhaustiveness check; the hook keeps routes short. In Elysia, a hook applies only to the routes registered after it, so register `onError` first.
