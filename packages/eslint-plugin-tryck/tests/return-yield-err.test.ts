import { returnYieldErr } from '../src/rules/return-yield-err.ts'
import { tester, tryck } from './tester.ts'

const unreturned = [{ messageId: 'unreturned' as const }]

tester.run('return-yield-err', returnYieldErr, {
  invalid: [
    {
      code: `${tryck}\ngen(function* run() { const user = yield* find('1'); if (!user) yield* err(new NotFound()); return user })`,
      errors: unreturned,
      output: `${tryck}\ngen(function* run() { const user = yield* find('1'); if (!user) return yield* err(new NotFound()); return user })`
    },
    {
      code: `${tryck}\ngen(function* run() { if (Math.random()) { yield* T.err('late') } return 1 })`,
      errors: unreturned,
      output: `${tryck}\ngen(function* run() { if (Math.random()) { return yield* T.err('late') } return 1 })`
    }
  ],
  valid: [
    `${tryck}\ngen(function* run() { if (Math.random()) return yield* err('x'); return 1 })`,
    `${tryck}\ngen(function* run() { yield* find('1'); return 1 })`,
    `declare const err: (e: string) => Generator\nfunction* run() { yield* err('x') }`
  ]
})
