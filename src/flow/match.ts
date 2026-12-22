import { handlerFor, whenSettled } from '../utils/dispatch'
import { isTagged } from '../utils/inspect'

import type { ErrorOf, Result, ValueOf } from '../core/result'
import type {
  HandlerReturn,
  NoExtraKeys,
  MaybeAsyncResult,
  Settled,
  TagOf
} from '../utils/dispatch'

type Handler<V, R> = (value: V) => R

type ByTag<E, R> = {
  readonly [K in TagOf<E>]: Handler<Extract<E, { readonly _tag: K }>, R>
}

type Exhaustive<E, R> = ByTag<E, R> & { readonly err?: never }

type Fallback<E, R> = Partial<ByTag<E, R>> & { readonly err: Handler<E, R> }

type ErrHandlers<E, R> = [E] extends [{ readonly _tag: string }]
  ? Exhaustive<E, R> | Fallback<E, R>
  : Fallback<E, R>

type EveryTag<E, R> = [E] extends [{ readonly _tag: string }]
  ? Exhaustive<E, R>
  : Fallback<E, R>

interface OkHandler<T, R> {
  readonly ok: Handler<T, R>
}

export type Handlers<T, E, R> = OkHandler<T, R> & ErrHandlers<E, R>

interface MatchTable<V, R> {
  readonly ok: Handler<V, R>
  readonly err?: Handler<V, R>
  readonly [tag: string]: Handler<V, R> | undefined
}

const matchSettled = <T, E, R>(
  result: Result<T, E>,
  handlers: MatchTable<T | E, R>
): R => {
  if (result.ok === true) return handlers.ok(result.value)

  const handle = handlerFor(handlers, result.error)

  if (!handle) {
    const tag = isTagged(result.error) ? `"${result.error._tag}"` : 'this error'

    throw new TypeError(
      `tryck: no handler for ${tag}; add one or an err handler`,
      { cause: result.error }
    )
  }

  return handle.call(handlers, result.error)
}

/**
 * Folds a `Result` into one value, with a handler per outcome. Tagged errors
 * need a handler per `_tag`; `err` handles whatever is left.
 *
 * @example
 * await match(signUp(body), {
 *   ok: () => 201,
 *   ValidationError: () => 400,
 *   EmailTaken: () => 409
 * }) // number
 */

export function match<
  Input extends MaybeAsyncResult,
  H extends NoExtraKeys<H, 'ok' | 'err' | TagOf<ErrorOf<Awaited<Input>>>>
>(
  result: Input,
  handlers: Handlers<
    ValueOf<Awaited<Input>>,
    ErrorOf<Awaited<Input>>,
    unknown
  > &
    H
): Settled<Input, HandlerReturn<H>>

// Listed last, so a table without err is reported here and names the tag.
export function match<
  Input extends MaybeAsyncResult,
  H extends NoExtraKeys<H, 'ok' | 'err' | TagOf<ErrorOf<Awaited<Input>>>>
>(
  result: Input,
  handlers: OkHandler<ValueOf<Awaited<Input>>, unknown> &
    EveryTag<ErrorOf<Awaited<Input>>, unknown> &
    H
): Settled<Input, HandlerReturn<H>>

export function match<T, E, R>(
  result: Result<T, E> | PromiseLike<Result<T, E>>,
  handlers: MatchTable<T | E, R>
): R | Promise<R> {
  return whenSettled(result, settled => matchSettled(settled, handlers))
}
