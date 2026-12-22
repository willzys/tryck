import { err, gen, ok, taggedError } from 'tryck'

export class NotANumber extends taggedError('NotANumber')<{ text: string }> {}

export const toNumber = (text: string) => {
  const value = Number(text)

  return Number.isNaN(value) ? err(new NotANumber({ text })) : ok(value)
}

export const total = (price: string, amount: string) =>
  gen(function* () {
    const first = yield* toNumber(price)
    const second = yield* toNumber(amount)

    return first * second
  })
