import { expect, test } from 'bun:test'

import { ok } from 'tryck'

import type * as Lesson from '../solutions/05-async'

const folder = process.env['LEARN_FOLDER'] ?? 'exercises'

const lesson: typeof Lesson = await import(`../${folder}/05-async.ts`)

test('finds an active user', async () => {
  expect(await lesson.nameOf('1')).toEqual(ok('Ana'))
})

test('stops on a missing or banned user', async () => {
  expect(await lesson.nameOf('9')).toMatchObject({
    error: { _tag: 'NotFound' }
  })
  expect(await lesson.nameOf('2')).toMatchObject({ error: { _tag: 'Banned' } })
})
