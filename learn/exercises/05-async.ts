// 5. Await, then yield*
//
// This file does not compile, for two reasons:
//
// - yield* cannot take a promise. Await it first: yield* await findUser(id).
// - TypeScript does not know that yield* err(...) ends the function, so user
//   may still be undefined after the guard. Return it: return yield* err(...).
//
// Docs: README.md, Common mistakes

import { err, gen, ok, taggedError } from 'tryck'

export class Banned extends taggedError('Banned') {}

export class NotFound extends taggedError('NotFound') {}

interface User {
  banned: boolean
  name: string
}

const users = new Map<string, User>([
  ['1', { banned: false, name: 'Ana' }],
  ['2', { banned: true, name: 'Bia' }]
])

const loadUsers = () => Promise.resolve(ok(users))

export const nameOf = (id: string) =>
  gen(async function* () {
    const loaded = yield* loadUsers()
    const user = loaded.get(id)

    if (!user) yield* err(new NotFound())

    if (user.banned) return yield* err(new Banned())

    return user.name
  })
