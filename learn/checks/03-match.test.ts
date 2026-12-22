import { expect, test } from 'bun:test'

import { err, ok } from 'tryck'

import type * as Lesson from '../solutions/03-match'

const folder = process.env['LEARN_FOLDER'] ?? 'exercises'

const lesson: typeof Lesson = await import(`../${folder}/03-match.ts`)

test('answers every outcome', () => {
  expect(lesson.statusOf(ok('Ana'))).toBe(200)
  expect(lesson.statusOf(err(new lesson.NotFound()))).toBe(404)
  expect(lesson.statusOf(err(new lesson.Banned()))).toBe(403)
})
