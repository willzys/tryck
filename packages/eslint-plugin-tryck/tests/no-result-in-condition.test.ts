import { noResultInCondition } from '../src/rules/no-result-in-condition.ts'
import { tester, tryck } from './tester.ts'

const always = [{ messageId: 'always' as const }]

tester.run('no-result-in-condition', noResultInCondition, {
  invalid: [
    { code: `${tryck}\nif (find('1')) log('x')`, errors: always },
    {
      code: `${tryck}\nasync () => { if (await remove('1')) log('x') }`,
      errors: always
    },
    { code: `${tryck}\nif (!find('1')) log('x')`, errors: always },
    { code: `${tryck}\nconst n = find('1') ? 1 : 2`, errors: always },
    { code: `${tryck}\nconst n = find('1') ?? 'x'`, errors: always },
    { code: `${tryck}\nconst n = find('1') || 'x'`, errors: always },
    { code: `${tryck}\nconst n = find('1') && 'x'`, errors: always },
    { code: `${tryck}\nwhile (find('1')) log('x')`, errors: always },
    {
      code: `${tryck}\ndeclare const ready: boolean\nif (ready && find('1')) log('x')`,
      errors: always
    },
    {
      code: `${tryck}\nconst found = find('1')\nif ((found)) log('x')`,
      errors: always
    }
  ],
  valid: [
    `${tryck}\nif (find('1').ok) log('x')`,
    `${tryck}\ndeclare const maybe: Result<number, NotFound> | undefined\nif (maybe) log('x')`,
    `${tryck}\ndeclare const ready: boolean\nconst n = ready ? find('1') : find('2')`,
    `${tryck}\ndeclare const ready: boolean\nconst n = ready && find('1')`,
    `declare const loose: any\nif (loose) loose()`,
    `declare const reply: { ok: boolean; status: number }\nif (reply) reply.ok`,
    `${tryck}\ndeclare const never: never\nif (never) log('x')`,
    `for (;;) { break }`
  ]
})
