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
declare const session: { withTransaction: <T>(run: () => Promise<T>) => Promise<T> }
declare const runInTransaction: <T>(run: () => Promise<T>) => Promise<T>
declare const inTx: <T>(run: (tx: string) => Promise<T>) => Promise<T>
declare const store: { atomically: <T>(run: () => Promise<T>) => Promise<T> }
declare const withTransaction: <T, E>(run: () => Promise<Result<T, E>>) => Promise<Result<T, E>>
declare const transactional: <R extends Result<unknown, unknown>>(run: () => Promise<R>) => Promise<R>
`

const commits = [{ messageId: 'commits' as const }]

tester.run('no-result-in-transaction', noResultInTransaction, {
  invalid: [
    {
      code: `${tryck}${db}\nconst r = session.withTransaction(async () => find('1'))`,
      errors: commits
    },
    {
      code: `${tryck}${db}\nconst r = runInTransaction(async () => find('1'))`,
      errors: commits
    },
    {
      code: `${tryck}${db}\nconst r = inTx(async () => find('1'))`,
      errors: commits,
      options: [{ names: ['inTx'] }]
    },
    {
      code: `${tryck}${db}\nconst r = store.atomically(async () => find('1'))`,
      errors: commits,
      options: [{ names: ['atomically'] }]
    },
    {
      code: `${tryck}${db}\nconst r = db.transaction(async () => find('1'))`,
      errors: commits,
      options: [{ names: ['inTx'] }]
    },
    {
      code: `${tryck}\ndeclare const loose: any\nconst r = loose.transaction(async () => find('1'))`,
      errors: commits
    },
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
    `${tryck}${db}\nconst r = withTransaction(async () => find('1'))`,
    `${tryck}${db}\nconst r = transactional(async () => find('1'))`,
    `${tryck}${db}\nconst r = inTx(async () => find('1'))`,
    `${tryck}\ndeclare const begin: <T>(run: () => T) => T\nconst r = begin(() => find('1'))`,
    `${tryck}\ndeclare const loose: any\nconst r = loose.transaction(1)`,
    `${tryck}${db}\nconst r = db.transaction(async () => unwrap(find('1')))`,
    `${tryck}${db}\nconst r = db.transaction(async () => 1)`,
    `${tryck}\ndeclare const jobs: { execute: <T>(run: () => T) => T }\nconst r = jobs.execute(() => find('1'))`,
    `${tryck}\nconst r = ['1'].map(find)`
  ]
})
