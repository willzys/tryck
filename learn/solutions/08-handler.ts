import { attempt, gen, match, parse, taggedError } from 'tryck'
import { z } from 'zod'

import type { Result } from 'tryck'

export class EmailTaken extends taggedError('EmailTaken') {}

export class InvalidJson extends taggedError('InvalidJson') {}

export const Signup = z.object({ email: z.email() })

type Insert = (email: string) => Promise<Result<string, EmailTaken>>

const signUp = (body: string, insert: Insert) =>
  gen(async function* () {
    const json = yield* attempt(
      () => JSON.parse(body),
      [SyntaxError, InvalidJson]
    )

    const { email } = yield* parse(Signup, json)

    return yield* await insert(email)
  })

export const handle = (body: string, insert: Insert): Promise<number> =>
  match(signUp(body, insert), {
    EmailTaken: () => 409,
    InvalidJson: () => 400,
    ValidationError: () => 422,
    ok: () => 201
  })
