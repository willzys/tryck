import { afterAll, describe, it } from 'bun:test'

import { RuleTester } from '@typescript-eslint/rule-tester'

// RuleTester needs a test framework; bun:test has the same shape.
RuleTester.afterAll = afterAll

RuleTester.describe = describe

RuleTester.it = it

RuleTester.itOnly = it.only

/** Parses each case as fixtures/file.ts, with types from tryck's source. */
export const tester = new RuleTester({
  languageOptions: {
    parserOptions: {
      project: './tsconfig.json',
      tsconfigRootDir: new URL('fixtures', import.meta.url).pathname
    }
  }
})

/** The real types, from the source of tryck. */
export const tryck = `
import { all, attempt, err, gen, mapErr, match, ok, recover, taggedError } from 'tryck'
import * as T from 'tryck'
import { gen as chain } from 'tryck'
import type { Result } from 'tryck'
class NotFound extends taggedError('NotFound') {}
declare const find: (id: string) => Result<number, NotFound>
declare const findLater: (id: string) => Promise<Result<number, NotFound>>
declare const remove: (id: string) => Promise<Result<void, NotFound>>
declare const notify: (id: string) => Promise<void>
declare const log: (line: string) => void
`
