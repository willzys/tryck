import { expect, test } from 'bun:test'

import { err, ok } from 'tryck'

import type * as Lesson from '../solutions/08-handler'

const folder = process.env['LEARN_FOLDER'] ?? 'exercises'

const lesson: typeof Lesson = await import(`../${folder}/08-handler.ts`)

const valid = '{"email":"ana@tryck.dev"}'

const insert = (email: string) => Promise.resolve(ok(email))

test('creates the user', async () => {
  expect(await lesson.handle(valid, insert)).toBe(201)
})

test('answers 400 to a body that is not JSON', async () => {
  expect(await lesson.handle('{', insert)).toBe(400)
})

test('answers 422 to an invalid email', async () => {
  expect(await lesson.handle('{"email":"ana"}', insert)).toBe(422)
})

test('answers 409 to a taken email', async () => {
  const taken = () => Promise.resolve(err(new lesson.EmailTaken()))

  expect(await lesson.handle(valid, taken)).toBe(409)
})

test('lets a bug reject', async () => {
  const buggy = () => Promise.reject(new TypeError('insert is broken'))

  await expect(lesson.handle(valid, buggy)).rejects.toThrow('insert is broken')
})
