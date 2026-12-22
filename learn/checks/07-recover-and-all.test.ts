import { expect, test } from 'bun:test'

import { err, ok } from 'tryck'

import type * as Lesson from '../solutions/07-recover-and-all'

const folder = process.env['LEARN_FOLDER'] ?? 'exercises'

const lesson: typeof Lesson = await import(`../${folder}/07-recover-and-all.ts`)

const found = (value: string) => () => Promise.resolve(ok(value))

const noUser = () => Promise.resolve(err(new lesson.UserNotFound()))

const noPlan = () => Promise.resolve(err(new lesson.PlanNotFound()))

test('loads both', async () => {
  expect(await lesson.loadPage(found('Ana'), found('pro'))).toEqual(
    ok({ plan: 'pro', user: 'Ana' })
  )
})

test('uses the guest when the user is missing', async () => {
  expect(await lesson.loadPage(noUser, found('free'))).toEqual(
    ok({ plan: 'free', user: 'guest' })
  )
})

test('keeps a missing plan as an error', async () => {
  expect(await lesson.loadPage(found('Ana'), noPlan)).toMatchObject({
    error: { _tag: 'PlanNotFound' },
    ok: false
  })
})
