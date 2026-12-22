export const isBigint = (value: unknown): value is bigint =>
  typeof value === 'bigint'

export const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null

export const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof value === 'object' &&
  value !== null &&
  'then' in value &&
  typeof value.then === 'function'

export const isTagged = <V>(value: V): value is V & { readonly _tag: string } =>
  typeof value === 'object' &&
  value !== null &&
  '_tag' in value &&
  typeof value._tag === 'string'

export const isSettled = <T>(
  items: readonly (T | PromiseLike<T>)[]
): items is readonly T[] => !items.some(isThenable)

// JSON drops an undefined value or error, so only ok is required.
export const hasOk = <V>(value: V): value is V & { readonly ok: unknown } =>
  typeof value === 'object' && value !== null && 'ok' in value

export const isIterating = <V>(
  value: V
): value is V & { readonly next: unknown } =>
  typeof value === 'object' && value !== null && 'next' in value

export const isResult = <V>(value: V): value is V & { readonly ok: boolean } =>
  typeof value === 'object' &&
  value !== null &&
  'ok' in value &&
  (value.ok === true
    ? 'value' in value
    : value.ok === false && 'error' in value)
