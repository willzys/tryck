import { mustUseResult } from '../src/rules/must-use-result.ts'
import { tester, tryck } from './tester.ts'

// The same shape from another copy, or written by hand.
const copy = `
type Copy<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E }
declare const save: () => Copy<string, 'conflict'>
declare const saveLater: () => PromiseLike<Copy<string, 'conflict'>>
`

const dropped = [{ messageId: 'dropped' as const }]

tester.run('must-use-result', mustUseResult, {
  invalid: [
    { code: `${tryck}\nfind('1')`, errors: dropped },
    { code: `${tryck}\nfindLater('1')`, errors: dropped },
    { code: `${tryck}\nasync () => { await remove('1') }`, errors: dropped },
    { code: `${tryck}\nerr(new NotFound())`, errors: dropped },
    { code: `${tryck}\nmapErr(find('1'), () => 'x')`, errors: dropped },
    {
      code: `${tryck}\nrecover(findLater('1'), { NotFound: () => ok(0) })`,
      errors: dropped
    },
    {
      code: `${tryck}\nattempt(() => JSON.parse('1'), SyntaxError)`,
      errors: dropped
    },
    {
      code: `${tryck}\ngen(async function* run() { return 1 })`,
      errors: dropped
    },
    { code: `${copy}\nsave()`, errors: dropped },
    { code: `${copy}\nasync () => { saveLater() }`, errors: dropped },
    {
      code: `${tryck}\nfunction handle() { if (Math.random()) find('1') }`,
      errors: dropped
    },
    {
      code: `${tryck}\ndeclare const svc: { del?: (id: string) => Result<void, NotFound> } | undefined\nsvc?.del?.('1')`,
      errors: dropped
    },
    {
      code: `${tryck}\ndeclare const ready: boolean\nready && find('1')`,
      errors: dropped
    },
    {
      code: `${tryck}\ndeclare const ready: boolean\nready ? find('1') : undefined`,
      errors: dropped
    },
    {
      code: `${tryck}\ndeclare const maybe: () => Result<number, NotFound> | null\nmaybe()`,
      errors: dropped
    },
    { code: `${tryck}\nfindLater('1').catch(() => null)`, errors: dropped },
    {
      code: `${tryck}\nasync () => { await Promise.all(['1', '2'].map(remove)) }`,
      errors: dropped
    },
    { code: `${tryck}\nfind('1'), log('x')`, errors: dropped },
    {
      code: `${tryck}\nfunction twice<T extends Result<number, NotFound>>(run: () => T) { run() }`,
      errors: dropped
    }
  ],
  valid: [
    `${tryck}\nconst kept = find('1')`,
    `${tryck}\nlet later: unknown\nlater = findLater('1')`,
    `${tryck}\nconst run = () => find('1')`,
    `${tryck}\nasync () => { const r = await remove('1'); if (!r.ok) throw r.error }`,
    `${tryck}\nvoid find('1')`,
    `${tryck}\nasync () => { void remove('1') }`,
    `${tryck}\nmatch(find('1'), { ok: () => 1, NotFound: () => 2 })`,
    `${tryck}\nconst total = gen(function* run() { const value = yield* find('1'); return value })`,
    `${copy}\nconst kept = save()`,
    `declare const log: (line: string) => void\nlog('x')`,
    `declare const fetchJson: () => Promise<{ ok: boolean; status: number }>\nfetchJson()`,
    `declare const shaped: () => { ok: true }\nshaped()`
  ]
})
