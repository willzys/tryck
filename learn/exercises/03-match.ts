// 3. Handle every error
//
// This file does not compile: match needs a handler for every error, and
// Banned has none. Answer 403 for it. The compiler may suggest an err
// handler, but that would also swallow the errors you add later.
//
// Docs: docs/api.md, match

import { match, taggedError } from 'tryck'

import type { Result } from 'tryck'

export class NotFound extends taggedError('NotFound') {}

export class Banned extends taggedError('Banned') {}

export const statusOf = (result: Result<string, NotFound | Banned>) =>
  match(result, {
    NotFound: () => 404,
    ok: () => 200
  })
