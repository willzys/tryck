import { mustUseResult } from '../src/rules/must-use-result.ts'
import { tester, tryck } from './tester.ts'

// The same shape from another copy, or written by hand.
const copy = `
type Copy<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E }
declare const save: () => Copy<string, 'conflict'>
declare const saveLater: () => PromiseLike<Copy<string, 'conflict'>>
`

const dropped = [{ messageId: 'dropped' as const }]

// Drops the last target in the code, and offers to discard it.
const drops = (code: string, target: string) => {
  const at = code.lastIndexOf(target)
  const output = `${code.slice(0, at)}void ${code.slice(at)}`

  return {
    code,
    errors: [
      {
        messageId: 'dropped' as const,
        suggestions: [{ messageId: 'discard' as const, output }]
      }
    ]
  }
}

const ignored = [{ messageId: 'ignored' as const }]
const unread = [{ messageId: 'unread' as const }]

const button = `
declare const button: { onClick: (run: (() => void) | undefined) => void }
`

tester.run('must-use-result', mustUseResult, {
  invalid: [
    drops(
      `${tryck}\nasync () => { await Promise.allSettled(['1'].map(remove)) }`,
      'await Promise.allSettled'
    ),
    drops(
      `${tryck}\nPromise.allSettled([remove('1'), notify('1')])`,
      'Promise.allSettled'
    ),
    { code: `${tryck}\nremove('1').then(() => 1)`, errors: unread },
    {
      code: `${tryck}\nconst done = remove('1').then(function () { return 1 })`,
      errors: unread
    },
    {
      code: `${tryck}\ndeclare const refresh: () => void\nconst done = remove('1').then(refresh, () => null)`,
      errors: unread
    },
    {
      code: `${tryck}\nconst done = Promise.all(['1'].map(remove)).then(() => 1)`,
      errors: unread
    },
    {
      code: `${tryck}\nconst done = Promise.allSettled(['1'].map(remove)).then(() => 1)`,
      errors: unread
    },
    {
      code: `${tryck}\nconst r = gen(async function* () { remove('1') })`,
      errors: [
        {
          messageId: 'dropped',
          suggestions: [
            {
              data: { unwraps: 'yield* await' },
              messageId: 'unwrap',
              output: `${tryck}\nconst r = gen(async function* () { yield* await remove('1') })`
            },
            {
              messageId: 'discard',
              output: `${tryck}\nconst r = gen(async function* () { void remove('1') })`
            }
          ]
        }
      ]
    },
    { code: `${tryck}\n['1'].forEach(id => find(id))`, errors: ignored },
    { code: `${tryck}\n['1'].forEach(remove)`, errors: ignored },
    {
      code: `${tryck}${button}\nbutton.onClick(() => { return remove('1') })`,
      errors: ignored
    },
    { code: `${tryck}\nsetTimeout(() => remove('1'), 10)`, errors: ignored },
    drops(`${tryck}\nfind('1')`, "find('1')"),
    drops(`${tryck}\nfindLater('1')`, "findLater('1')"),
    drops(`${tryck}\nasync () => { await remove('1') }`, "await remove('1')"),
    drops(`${tryck}\nerr(new NotFound())`, 'err(new NotFound())'),
    drops(`${tryck}\nmapErr(find('1'), () => 'x')`, 'mapErr('),
    drops(
      `${tryck}\nrecover(findLater('1'), { NotFound: () => ok(0) })`,
      'recover('
    ),
    drops(`${tryck}\nattempt(() => JSON.parse('1'), SyntaxError)`, 'attempt('),
    drops(`${tryck}\ngen(async function* run() { return 1 })`, 'gen(async'),
    drops(`${copy}\nsave()`, 'save()'),
    drops(`${copy}\nasync () => { saveLater() }`, 'saveLater()'),
    drops(
      `${tryck}\nfunction handle() { if (Math.random()) find('1') }`,
      "find('1')"
    ),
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
    drops(
      `${tryck}\ndeclare const maybe: () => Result<number, NotFound> | null\nmaybe()`,
      'maybe()'
    ),
    drops(`${tryck}\nfindLater('1').catch(() => null)`, "findLater('1')"),
    drops(
      `${tryck}\nasync () => { await Promise.all(['1', '2'].map(remove)) }`,
      'await Promise.all'
    ),
    { code: `${tryck}\nfind('1'), log('x')`, errors: dropped },
    drops(
      `${tryck}\nfunction twice<T extends Result<number, NotFound>>(run: () => T) { run() }`,
      'run() }'
    )
  ],
  valid: [
    `${tryck}\nconst pending = remove('1')\nconst done = pending.then(() => pending)`,
    `${tryck}\nasync () => { await Promise.allSettled([notify('1')]) }`,
    `${tryck}\nconst all = Promise.allSettled(['1'].map(remove))`,
    `${tryck}\nvoid Promise.allSettled(['1'].map(remove))`,
    `${tryck}\nconst done = remove('1').then(result => result.ok)`,
    `${tryck}\nconst done = remove('1').then((...results) => results.length)`,
    `${tryck}\nconst done = notify('1').then(() => 1)`,
    `${tryck}\nconst done = remove('1').then(undefined, () => null)`,
    `${tryck}\nconst done = remove('1').then()`,
    `${tryck}\nvoid remove('1').then(() => 1)`,
    `${tryck}\ndeclare const steps: { then: (run: () => void) => void }\nsteps.then(() => {})`,
    `${tryck}\n['1'].forEach(id => void find(id))`,
    `${tryck}\n['1'].forEach(id => { void find(id) })`,
    `${tryck}\n['1'].forEach(id => match(find(id), { err: () => 0, ok: () => 1 }))`,
    `${tryck}\nconst all = ['1'].map(id => find(id))`,
    `${tryck}${button}\nbutton.onClick(undefined)`,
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
