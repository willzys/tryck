import { noResultInTransaction } from '../src/rules/no-result-in-transaction.ts'
import { tester, tryck } from './tester.ts'

const db = `
declare const db: {
  transaction: <T>(run: (tx: string) => Promise<T>, options?: object) => Promise<T>
  $transaction: <T>(run: (tx: string) => Promise<T>) => Promise<T>
}
declare const kysely: {
  transaction: () => { execute: <T>(run: (tx: string) => Promise<T>) => Promise<T> }
}
`

const commits = [{ messageId: 'commits' as const }]

tester.run('no-result-in-transaction', noResultInTransaction, {
  invalid: [
    {
      code: `${tryck}${db}\nconst r = db.transaction(async () => find('1'))`,
      errors: commits
    },
    {
      code: `${tryck}${db}\nconst r = db.transaction(() => remove('1'), {})`,
      errors: commits
    },
    {
      code: `${tryck}${db}\nconst r = db.$transaction(tx => gen(async function* () { yield* find(tx) }))`,
      errors: commits
    },
    {
      code: `${tryck}${db}\nconst r = kysely.transaction().execute(async () => find('1'))`,
      errors: commits
    },
    {
      code: `${tryck}${db}\nconst r = db.transaction(remove)`,
      errors: commits
    }
  ],
  valid: [
    `${tryck}${db}\nconst r = db.transaction(async () => unwrap(find('1')))`,
    `${tryck}${db}\nconst r = db.transaction(async () => 1)`,
    `${tryck}\ndeclare const jobs: { execute: <T>(run: () => T) => T }\nconst r = jobs.execute(() => find('1'))`,
    `${tryck}\nconst r = ['1'].map(find)`
  ]
})
