import { expect, test } from 'bun:test'

import { ok } from 'tryck'

import type * as Lesson from '../solutions/06-translate'

const folder = process.env['LEARN_FOLDER'] ?? 'exercises'

const lesson: typeof Lesson = await import(`../${folder}/06-translate.ts`)

test('returns the inserted id', async () => {
  expect(await lesson.signUp(() => Promise.resolve('7'))).toEqual(ok('7'))
})

test('turns a duplicate into EmailTaken', async () => {
  const insert = () => Promise.reject(new lesson.DbError('unique'))

  expect(await lesson.signUp(insert)).toMatchObject({
    error: { _tag: 'EmailTaken' },
    ok: false
  })
})

test('keeps throwing a lost connection', async () => {
  const insert = () => Promise.reject(new lesson.DbError('connection'))

  await expect(lesson.signUp(insert)).rejects.toThrow('connection')
})
