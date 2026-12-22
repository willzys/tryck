import { attempt, taggedError, when } from 'tryck'

export class DbError extends Error {
  readonly code: string

  constructor(code: string) {
    super(`database: ${code}`)
    this.code = code
  }
}

export class EmailTaken extends taggedError('EmailTaken') {}

const taken = when(DbError, failure => failure.code === 'unique')

export const signUp = (insert: () => Promise<string>) =>
  attempt(insert, [taken, EmailTaken])
