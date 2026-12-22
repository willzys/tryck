import { requireYieldStar } from '../src/rules/require-yield-star.ts'
import { tester, tryck } from './tester.ts'

const star = (output: string) => [
  {
    messageId: 'plain' as const,
    suggestions: [{ messageId: 'star' as const, output: `${tryck}\n${output}` }]
  }
]

tester.run('require-yield-star', requireYieldStar, {
  invalid: [
    {
      code: `${tryck}\ngen(function* run() { const value = yield find('1'); return value })`,
      errors: star(
        "gen(function* run() { const value = yield* find('1'); return value })"
      )
    },
    {
      code: `${tryck}\nchain(async function* run() { yield await findLater('1') })`,
      errors: star(
        "chain(async function* run() { yield* await findLater('1') })"
      )
    },
    {
      code: `${tryck}\nT.gen(function* run() { yield find('1') })`,
      errors: star("T.gen(function* run() { yield* find('1') })")
    },
    {
      code: `${tryck}\ngen(function* run() { yield; return 1 })`,
      errors: [{ messageId: 'plain' as const, suggestions: [] }]
    }
  ],
  valid: [
    `${tryck}\ngen(function* run() { return yield* find('1') })`,
    `${tryck}\nfunction* numbers() { yield 1 }`,
    `${tryck}\ngen(function* run() { const inner = function* () { yield 1 }; return yield* find('1') })`,
    `declare const gen: (body: () => Generator) => void\ngen(function* run() { yield 1 })`
  ]
})
