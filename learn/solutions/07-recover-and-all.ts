import { all, gen, ok, recover, taggedError } from 'tryck'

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
    const [user, plan] = yield* await all([
      recover(findUser(), { UserNotFound: () => ok(guest) }),
      findPlan()
    ])

    return { plan, user }
  })
