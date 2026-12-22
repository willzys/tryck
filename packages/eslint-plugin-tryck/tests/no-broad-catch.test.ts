import { noBroadCatch } from '../src/rules/no-broad-catch.ts'
import { tester, tryck } from './tester.ts'

const everything = [{ messageId: 'everything' as const }]
const bugs = [{ messageId: 'bugs' as const }]

tester.run('no-broad-catch', noBroadCatch, {
  invalid: [
    {
      code: `${tryck}\nconst r = attempt(() => log('x'), Error)`,
      errors: everything
    },
    {
      code: `${tryck}\nconst r = safe(find, SyntaxError, Error)`,
      errors: everything
    },
    {
      code: `${tryck}\nconst r = attempt(() => log('x'), [Error, NotFound])`,
      errors: everything
    },
    {
      code: `${tryck}\nconst r = attempt(() => log('x'), TypeError)`,
      errors: bugs
    },
    {
      code: `${tryck}\nconst r = attempt(() => log('x'), [ReferenceError, NotFound])`,
      errors: bugs
    },
    {
      code: `${tryck}\nconst r = attempt(async () => { const a = await fetch('/'); return a.json() }, TypeError)`,
      errors: bugs
    }
  ],
  valid: [
    `${tryck}\nconst r = attempt(() => JSON.parse('1'), SyntaxError)`,
    `${tryck}\nconst r = attempt(() => fetch('/'), [TypeError, NotFound])`,
    `${tryck}\nconst r = attempt(() => new URL('/'), TypeError)`,
    `${tryck}\nconst r = attempt(() => log('x'), when(Error, e => e.message === 'x'))`,
    `${tryck}\nclass TypeError extends taggedError('TypeError') {}\nconst r = attempt(() => log('x'), TypeError)`,
    `const attempt = (run: () => void, type: unknown) => type\nattempt(() => {}, Error)`
  ]
})
