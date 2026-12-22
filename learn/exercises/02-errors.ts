// 2. Name an error
//
// null does not say what went wrong. Define a UserNotFound error with an id
// field, then return ok(user) or err(new UserNotFound({ id })).
//
// Docs: docs/api.md, ok, err and taggedError

interface User {
  id: string
  name: string
}

const users = new Map<string, User>([['1', { id: '1', name: 'Ana' }]])

export const findUser = (id: string) => users.get(id) ?? null
