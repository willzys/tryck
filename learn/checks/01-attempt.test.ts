import { expect, test } from 'bun:test'

import type * as Lesson from '../solutions/01-attempt'

const folder = process.env['LEARN_FOLDER'] ?? 'exercises'

const lesson: typeof Lesson = await import(`../${folder}/01-attempt.ts`)

test('reads a valid config', () => {
  expect(lesson.readConfig(() => '{"port":80}')).toEqual({ port: 80 })
})

test('falls back to the defaults on invalid JSON', () => {
  expect(lesson.readConfig(() => '{')).toEqual({ port: 3000 })
})

test('lets a bug throw', () => {
  const buggy = () => {
    throw new TypeError('load is broken')
  }

  expect(() => lesson.readConfig(buggy)).toThrow('load is broken')
})
