import { describe, expect, test } from 'bun:test'

import { all, gen, mapErr, match, ok, recover, revive, unwrap } from '../../src'

const notResult = JSON.parse('{"id":1}')
const takesResult = 'tryck: expected a result'
const takesGenerator = 'tryck: gen takes a function* or async function*'

describe('a value that is not a result', () => {
  test('is refused by match', () => {
    const fold = () => match(notResult, { err: () => 'err', ok: () => 'ok' })

    expect(fold).toThrow(takesResult)
  })

  test('is refused by unwrap', () => {
    expect(() => unwrap(notResult)).toThrow(takesResult)
  })

  test('is refused by recover', () => {
    expect(() => recover(notResult, {})).toThrow(takesResult)
  })

  test('is refused by mapErr', () => {
    expect(() => mapErr(notResult, String)).toThrow(takesResult)
  })

  test('is refused when missing', () => {
    const missing = JSON.parse('null')

    expect(() => unwrap(missing)).toThrow(takesResult)
  })

  test('is refused behind a promise', async () => {
    const pending = Promise.resolve(notResult)

    await expect(unwrap(pending)).rejects.toThrow(takesResult)
  })

  test('is refused by all', async () => {
    const later = Promise.resolve(notResult)

    expect(() => all([notResult])).toThrow(takesResult)
    await expect(all([later])).rejects.toThrow(takesResult)
  })
})

describe('a body that is not a generator', () => {
  test('is refused when it is a plain function', () => {
    // @ts-expect-error: gen takes a function*
    expect(() => gen(() => ok(1))).toThrow(takesGenerator)
  })

  test('is refused when it is an async function', () => {
    // @ts-expect-error: gen takes a function*
    expect(() => gen(async () => ok(1))).toThrow(takesGenerator)
  })
})

describe('a result without a value', () => {
  test('is revived after JSON drops the undefined', () => {
    const sent = JSON.parse(JSON.stringify(ok()))

    expect(revive(sent, {})).toEqual(ok())
  })
})
