// Narrowing with instanceof through Symbol.hasInstance needs TypeScript 5.3.

import { describe, expect, expectTypeOf, test } from 'bun:test'

import { when } from '../../src'

class HttpError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`HTTP ${status}`)
    this.status = status
  }
}

const missing = when(HttpError, failure => failure.status === 404)

describe('when with instanceof', () => {
  test('narrows with instanceof', () => {
    const thrown: Error = new HttpError(404)

    if (thrown instanceof missing) {
      expectTypeOf(thrown).toEqualTypeOf<HttpError>()
    }

    expect(thrown instanceof missing).toBe(true)
  })

  test('answers instanceof like a guarded class', () => {
    expect([
      new HttpError(404) instanceof missing,
      new HttpError(500) instanceof missing,
      new Error('plain') instanceof missing
    ]).toEqual([true, false, false])
  })
})
