import { err, ok, taggedError } from 'tryck'

import type { Result } from 'tryck'

export class TicketClosed extends taggedError('TicketClosed') {}

export const closeTicket = (
  id: string
): Promise<Result<string, TicketClosed>> =>
  Promise.resolve(id === 'closed' ? err(new TicketClosed()) : ok(id))

export const validate = (id: string): Result<string, TicketClosed> => ok(id)
