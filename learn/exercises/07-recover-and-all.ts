// 7. Recover from one error, collect several results
//
// The page needs a user and a plan. A missing user should become `guest`,
// while a missing plan is still an error. Use recover on findUser, and all to
// wait for both. The return type then lists PlanNotFound alone.
//
// Docs: docs/api.md, recover and all

import { gen, taggedError } from 'tryck'

import type { Result } from 'tryck'

export class UserNotFound extends taggedError('UserNotFound') {}

export class PlanNotFound extends taggedError('PlanNotFound') {}

export const guest = 'guest'

type Page = Result<{ plan: string; user: string }, PlanNotFound>

export const loadPage = (
  findUser: () => Promise<Result<string, UserNotFound>>,
  findPlan: () => Promise<Result<string, PlanNotFound>>
): Promise<Page> =>
  gen(async function* () {
    const user = yield* await findUser()
    const plan = yield* await findPlan()

    return { plan, user }
  })
