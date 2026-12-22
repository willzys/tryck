import { match, taggedError } from 'tryck'

import type { Result } from 'tryck'

export class NotFound extends taggedError('NotFound') {}

export class Banned extends taggedError('Banned') {}

export const statusOf = (result: Result<string, NotFound | Banned>) =>
  match(result, {
    Banned: () => 403,
    NotFound: () => 404,
    ok: () => 200
  })
