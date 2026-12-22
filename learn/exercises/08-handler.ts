// 8. Put it together
//
// Write the handler of a sign-up request, from its raw body to a status:
//
// - 400 when the body is not JSON. Translate SyntaxError into InvalidJson.
// - 422 when it does not fit Signup. parse returns a ValidationError.
// - 409 when insert returns EmailTaken.
// - 201 otherwise.
//
// Docs: examples/http-handler.md

import { taggedError } from 'tryck'
import { z } from 'zod'

import type { Result } from 'tryck'

export class EmailTaken extends taggedError('EmailTaken') {}

export class InvalidJson extends taggedError('InvalidJson') {}

export const Signup = z.object({ email: z.email() })

type Insert = (email: string) => Promise<Result<string, EmailTaken>>

export const handle = async (body: string, insert: Insert): Promise<number> => {
  await insert(body)

  return 500
}
