import { expect, test } from 'bun:test'

import { ok } from 'tryck'

import type * as Lesson from '../solutions/04-gen'

const folder = process.env['LEARN_FOLDER'] ?? 'exercises'

const lesson: typeof Lesson = await import(`../${folder}/04-gen.ts`)

test('multiplies two valid numbers', () => {
  expect(lesson.total('5', '3')).toEqual(ok(15))
})

test('stops at the first error', () => {
  expect(lesson.total('five', 'three')).toMatchObject({
    error: { _tag: 'NotANumber', text: 'five' },
    ok: false
  })
})

test('reports the second error too', () => {
  expect(lesson.total('5', 'three')).toMatchObject({
    error: { text: 'three' },
    ok: false
  })
})
