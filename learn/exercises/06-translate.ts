// 6. Translate the errors of a library
//
// DbError covers a taken email and a lost connection alike, so callers cannot
// tell them apart. Use when(DbError, test) to catch only the code 'unique',
// and a pair, [taken, EmailTaken], to turn it into your own error. A lost
// connection must keep throwing.
//
// Docs: docs/api.md, attempt and when

import { attempt, taggedError } from 'tryck'

export class DbError extends Error {
  readonly code: string

  constructor(code: string) {
    super(`database: ${code}`)
    this.code = code
  }
}

export class EmailTaken extends taggedError('EmailTaken') {}

export const signUp = (insert: () => Promise<string>) =>
  attempt(insert, DbError)
