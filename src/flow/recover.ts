import { handlerFor, whenSettled } from '../utils/dispatch'

import type { ErrorOf, Result, ValueOf } from '../core/result'
import type {
  HandlerReturn,
  NoExtraKeys,
  MaybeAsyncResult,
  Settled,
  TagOf
} from '../utils/dispatch'

type Recovery<E> = {
  readonly [K in TagOf<E>]?: (
    error: Extract<E, { readonly _tag: K }>
  ) => Result<unknown, unknown>
} & { readonly err?: (error: E) => Result<unknown, unknown> }

// The conditional defers until E is known, so TS before 5.7 types handler params.
type RecoveryOf<E> = [E] extends [{ readonly _tag: string }]
  ? Recovery<E>
  : Recovery<E>

type Left<E, H> = 'err' extends keyof H
  ? never
  : Exclude<E, { readonly _tag: keyof H }>

type Recovered<T, E, H> = Result<
  T | ValueOf<HandlerReturn<H>>,
  Left<E, H> | ErrorOf<HandlerReturn<H>>
>

type RecoveryTable<E, U, F> = Readonly<
  Partial<Record<string, (error: E) => Result<U, F>>>
>

const recoverSettled = <T, E, U, F>(
  result: Result<T, E>,
  handlers: RecoveryTable<E, U, F>
): Result<T | U, E | F> => {
  if (result.ok === true) return result

  const handle = handlerFor(handlers, result.error)

  return handle ? handle.call(handlers, result.error) : result
}

/**
 * Handles errors by `_tag` and removes them from the error type.
 *
 * @example
 * await recover(findUser(id), { NotFound: () => ok(guest) }) // Result<User, never>
 */

export function recover<
  Input extends MaybeAsyncResult,
  H extends NoExtraKeys<H, 'err' | TagOf<ErrorOf<Awaited<Input>>>>
>(
  result: Input,
  handlers: RecoveryOf<ErrorOf<Awaited<Input>>> & H
): Settled<
  Input,
  Recovered<ValueOf<Awaited<Input>>, ErrorOf<Awaited<Input>>, H>
>

export function recover<T, E, U, F>(
  result: Result<T, E> | PromiseLike<Result<T, E>>,
  handlers: RecoveryTable<E, U, F>
): Result<T | U, E | F> | Promise<Result<T | U, E | F>> {
  return whenSettled(result, settled => recoverSettled(settled, handlers))
}
