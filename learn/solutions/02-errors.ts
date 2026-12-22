import { err, ok, taggedError } from 'tryck'

interface User {
  id: string
  name: string
}

export class UserNotFound extends taggedError('UserNotFound')<{ id: string }> {}

const users = new Map<string, User>([['1', { id: '1', name: 'Ana' }]])

export const findUser = (id: string) => {
  const user = users.get(id)

  return user ? ok(user) : err(new UserNotFound({ id }))
}
