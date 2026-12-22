import { noFloatingInGen } from '../src/rules/no-floating-in-gen.ts'
import { tester, tryck } from './tester.ts'

const floating = [{ messageId: 'floating' as const }]

tester.run('no-floating-in-gen', noFloatingInGen, {
  invalid: [
    {
      code: `${tryck}\ngen(async function* run() { notify('1'); return yield* await findLater('1') })`,
      errors: floating
    },
    {
      code: `${tryck}\ngen(function* run() { notify('1'); return yield* find('1') })`,
      errors: floating
    },
    {
      code: `${tryck}\nchain(async function* run() { Promise.resolve(1); return 1 })`,
      errors: floating
    },
    {
      code: `${tryck}\ngen(async function* run() { !notify('1'); return 1 })`,
      errors: floating
    }
  ],
  valid: [
    `${tryck}\ngen(async function* run() { await notify('1'); return 1 })`,
    `${tryck}\ngen(async function* run() { void notify('1'); return 1 })`,
    `${tryck}\ngen(async function* run() { log('x'); return 1 })`,
    `${tryck}\ngen(async function* run() { const [a] = yield* await all([findLater('1')]); return a })`,
    `${tryck}\nasync function outside() { notify('1') }`,
    `${tryck}\ngen(async function* run() { findLater('1'); return 1 })`,
    `${tryck}\ngen(async function* run() { notify('1').catch(() => undefined); return 1 })`,
    `${tryck}\ngen(async function* run() { notify('1').then(log, log); return 1 })`
  ]
})
