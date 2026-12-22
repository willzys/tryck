import { match } from 'tryck'

import { closeTicket, validate } from './use-case'

export const route = async (id: string) => {
  await closeTicket(id)
  validate(id)
  void closeTicket(id)

  let kept = validate(id)
  kept = validate(id)

  return match(await closeTicket(id), {
    TicketClosed: () => 409,
    ok: () => (kept.ok ? 200 : 500)
  })
}
