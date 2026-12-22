// 4. Chain steps with yield*
//
// Checking ok after each step gets long. Rewrite total with
// gen(function* () { ... }): yield* gives back the value of an Ok, or stops
// at the first Err. Write yield*, with the star: a plain yield is an error.
//
// Docs: docs/api.md, gen

import { err, ok, taggedError } from 'tryck'

export class NotANumber extends taggedError('NotANumber')<{ text: string }> {}

export const toNumber = (text: string) => {
  const value = Number(text)

  return Number.isNaN(value) ? err(new NotANumber({ text })) : ok(value)
}

export const total = (price: string, amount: string) => {
  const first = toNumber(price)
  const second = toNumber(amount)

  // TODO: this ignores the errors.
  return ok((first.ok ? first.value : 0) * (second.ok ? second.value : 0))
}
