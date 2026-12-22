import { requireAwaitInAsyncGen } from '../src/rules/require-await-in-async-gen.ts'
import { tester, tryck } from './tester.ts'

const promise = [{ messageId: 'promise' as const }]

tester.run('require-await-in-async-gen', requireAwaitInAsyncGen, {
  invalid: [
    {
      code: `${tryck}\ngen(async function* run() { return yield* findLater('1') })`,
      errors: promise,
      output: `${tryck}\ngen(async function* run() { return yield* await findLater('1') })`
    },
    {
      code: `${tryck}\nconst pending = findLater('1')\ngen(async function* run() { return yield* pending })`,
      errors: promise,
      output: `${tryck}\nconst pending = findLater('1')\ngen(async function* run() { return yield* await pending })`
    },
    {
      code: `${tryck}\ngen(async function* run() { return yield* (Math.random() ? findLater('1') : findLater('2')) })`,
      errors: promise,
      output: `${tryck}\ngen(async function* run() { return yield* await (Math.random() ? findLater('1') : findLater('2')) })`
    }
  ],
  valid: [
    `${tryck}\ngen(async function* run() { return yield* await findLater('1') })`,
    `${tryck}\ngen(async function* run() { return yield* find('1') })`,
    `${tryck}\ngen(function* run() { return yield* find('1') })`
  ]
})
