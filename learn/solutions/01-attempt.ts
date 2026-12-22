import { attempt, match } from 'tryck'

export const defaults = { port: 3000 }

export const readConfig = (load: () => string): { port: number } =>
  match(
    attempt(() => JSON.parse(load()), SyntaxError),
    {
      err: () => defaults,
      ok: value => value
    }
  )
