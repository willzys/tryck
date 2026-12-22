import { expect, test } from 'bun:test'

import { ok } from 'tryck'

import type * as Lesson from '../solutions/02-errors'

const folder = process.env['LEARN_FOLDER'] ?? 'exercises'

const lesson: typeof Lesson = await import(`../${folder}/02-errors.ts`)

test('returns the user in an Ok', () => {
  expect(lesson.findUser('1')).toEqual(ok({ id: '1', name: 'Ana' }))
})

test('returns a UserNotFound with the id in an Err', () => {
  expect(lesson.findUser('9')).toMatchObject({
    error: { _tag: 'UserNotFound', id: '9' },
    ok: false
  })
})
