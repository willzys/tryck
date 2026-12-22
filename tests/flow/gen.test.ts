import { describe, expect, expectTypeOf, test } from 'bun:test'

import { err, gen, ok } from '../../src'

import type { ErrorOf, Result } from '../../src'

const half = (value: number): Result<number, 'odd'> =>
  value % 2 === 0 ? ok(value / 2) : err('odd')

const positive = (value: number): Result<number, 'negative'> =>
  value < 0 ? err('negative') : ok(value)

describe('gen', () => {
  test('unwraps oks and wraps the returned value', () => {
    const result = gen(function* () {
      const value = yield* half(8)

      return yield* positive(value)
    })

    expect(result).toEqual(ok(4))
  })

  test('collects every error into one union', () => {
    const result = gen(function* () {
      return yield* positive(yield* half(8))
    })

    expectTypeOf(result).toEqualTypeOf<Result<number, 'odd' | 'negative'>>()
  })

  test('stops at the first err', () => {
    let resumed = false

    const result = gen(function* () {
      yield* half(3)
      resumed = true

      return 0
    })

    expect(result).toEqual(err('odd'))
    expect(resumed).toBe(false)
  })

  test('fails early on a yielded err', () => {
    const result = gen(function* () {
      yield* err('guard')

      return 1
    })

    expectTypeOf(result).toEqualTypeOf<Result<number, 'guard'>>()
    expect(result).toEqual(err('guard'))
  })

  test('runs finally blocks when it short-circuits', () => {
    let released = false

    void gen(function* () {
      try {
        return yield* half(1)
      } finally {
        released = true
      }
    })

    expect(released).toBe(true)
  })

  test('lets a finally block replace the error with its own', () => {
    const result = gen(function* () {
      try {
        return yield* err('body' as const)
      } finally {
        yield* err('cleanup' as const)
      }
    })

    expectTypeOf(result).toEqualTypeOf<Result<never, 'body' | 'cleanup'>>()
    expect(result).toEqual(err('cleanup'))
  })

  test('lets a finally block fail a body that returned', async () => {
    const result = await gen(async function* () {
      try {
        return 1
      } finally {
        yield* err('cleanup')
      }
    })

    expect(result).toEqual(err('cleanup'))
  })

  test('passes through a returned result instead of nesting it', () => {
    const failed = gen(function* () {
      const value = yield* half(8)

      return value > 1 ? err('big' as const) : ok(value)
    })

    expectTypeOf(failed).toEqualTypeOf<Result<number, 'odd' | 'big'>>()
    expect(failed).toEqual(err('big'))
    expect(
      gen(function* () {
        return ok(1)
      })
    ).toEqual(ok(1))
  })

  test('passes through a result that came from JSON', () => {
    const failed = gen(function* () {
      const parsed: Result<number, 'remote'> = JSON.parse(
        '{"ok":false,"error":"remote"}'
      )

      return parsed
    })

    expect(failed).toEqual(err('remote'))
    expect(
      gen(function* () {
        const parsed: Result<number, never> = JSON.parse(
          '{"ok":true,"value":1}'
        )

        return parsed
      })
    ).toEqual(ok(1))
  })

  test('rejects a sync body that returns a promise', async () => {
    const forgotAsync = () =>
      // @ts-expect-error: a body that returns a promise must be async
      gen(function* () {
        return Promise.resolve(1)
      })

    expect(forgotAsync).toThrow('async function*')
    await expect(
      gen(async function* () {
        return await Promise.resolve(1)
      })
    ).resolves.toEqual(ok(1))
  })

  test('rejects a plain yield, which would skip unwrapping', () => {
    const plain = () =>
      // @ts-expect-error: yield a Result with yield*, not yield
      gen(function* () {
        yield 5

        return 1
      })

    expect(plain).toThrow('use yield* inside gen')
  })

  test('rejects a plain yield of an ok at runtime too', () => {
    const plain = () =>
      // @ts-expect-error: yield a Result with yield*, not yield
      gen(function* () {
        yield ok(5)

        return 1
      })

    expect(plain).toThrow('use yield* inside gen')
  })

  test('rejects a plain yield in async bodies', async () => {
    // @ts-expect-error: yield a Result with yield*, not yield
    const plain = gen(async function* () {
      yield 5

      return 1
    })

    await expect(plain).rejects.toThrow('use yield* inside gen')
  })

  test('passes through a result created by another copy of tryck', () => {
    class ForeignOk {
      *[Symbol.iterator]() {
        return this.value
      }

      readonly ok = true
      readonly value = 1
    }

    const foreign = new ForeignOk()

    expect(
      gen(function* () {
        return foreign
      })
    ).toBe(foreign)
  })

  test('returns data shaped like a result when it is wrapped in ok', () => {
    const reply = { error: 'invalid_auth', ok: false }

    expect(
      gen(function* () {
        return ok(reply)
      })
    ).toEqual(ok(reply))
  })

  test('wraps returned values that only look like results', () => {
    const response = new Response('body')

    const iterable = {
      *[Symbol.iterator]() {
        yield 1
      },
      ok: true
    }

    const flagged = Object.assign([1, 2], { ok: false })

    const returned = [response, iterable, flagged].map(value =>
      gen(function* () {
        return value
      })
    )

    expect(returned).toEqual([ok(response), ok(iterable), ok(flagged)])
  })

  test('lets defects thrown in the body escape', () => {
    const body = () =>
      gen(function* () {
        throw new TypeError('bug')
      })

    expect(body).toThrow(TypeError)
  })

  test('lets defects in async bodies reject', async () => {
    const result = gen(async function* () {
      yield* await Promise.resolve(half(8))
      throw new TypeError('bug')
    })

    await expect(result).rejects.toThrow(TypeError)
  })

  test('accepts a sync body that returns any', () => {
    const result = gen(function* () {
      yield* half(8)

      return JSON.parse('5')
    })

    expect(result).toEqual(ok(5))
  })

  test('awaits a promise returned from an async body', async () => {
    const later = <V>(value: V) => Promise.resolve(value)

    const failed = gen(async function* () {
      return later(half(1))
    })

    const passed = gen(async function* () {
      return later(8)
    })

    expect(await failed).toEqual(err('odd'))
    expect(await passed).toEqual(ok(8))
  })

  test('keeps the errors of a body that returns any', async () => {
    const sync = gen(function* () {
      yield* half(8)

      return JSON.parse('5')
    })

    const later = gen(async function* () {
      yield* half(1)

      return JSON.parse('5')
    })

    expectTypeOf<ErrorOf<typeof sync>>().toEqualTypeOf<'odd'>()
    expectTypeOf<ErrorOf<Awaited<typeof later>>>().toEqualTypeOf<'odd'>()
    expect(sync).toEqual(ok(5))
    expect(await later).toEqual(err('odd'))
  })

  test('runs async bodies', async () => {
    const result = gen(async function* () {
      const value = yield* await Promise.resolve(half(8))

      return yield* positive(value)
    })

    expectTypeOf(result).toEqualTypeOf<
      Promise<Result<number, 'odd' | 'negative'>>
    >()
    expect(await result).toEqual(ok(4))
  })

  test('short-circuits async bodies and runs their finally blocks', async () => {
    let released = false

    const result = await gen(async function* () {
      try {
        return yield* await Promise.resolve(half(1))
      } finally {
        released = true
      }
    })

    expect(result).toEqual(err('odd'))
    expect(released).toBe(true)
  })
})
