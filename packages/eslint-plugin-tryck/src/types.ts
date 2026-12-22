import type ts from 'typescript'

// Promise<Promise<...>> does not exist, but a type can claim it: stop early.
const awaitLimit = 4

const literalOf = (checker: ts.TypeChecker, type: ts.Type, key: string) => {
  const symbol = checker.getPropertyOfType(type, key)

  return symbol ? checker.getTypeOfSymbol(symbol) : undefined
}

const isBooleanLiteral = (
  checker: ts.TypeChecker,
  type: ts.Type | undefined,
  value: boolean
) =>
  type !== undefined &&
  checker.typeToString(type) === (value ? 'true' : 'false')

// An Ok or an Err by shape, not by name, so aliases and other copies of
// tryck count: { ok: true, value } or { ok: false, error }.
const isOutcome = (checker: ts.TypeChecker, type: ts.Type) => {
  const ok = literalOf(checker, type, 'ok')

  return (
    (isBooleanLiteral(checker, ok, true) &&
      checker.getPropertyOfType(type, 'value') !== undefined) ||
    (isBooleanLiteral(checker, ok, false) &&
      checker.getPropertyOfType(type, 'error') !== undefined)
  )
}

// What a ?. call, a && or a missing branch adds to a result carries no error
// to lose: undefined, null, void and the falsy literals.
const falsy = new Set(['undefined', 'null', 'void', 'false', '""', '0'])

const isFalsy = (checker: ts.TypeChecker, type: ts.Type) =>
  falsy.has(checker.typeToString(type))

const isResult = (checker: ts.TypeChecker, type: ts.Type): boolean => {
  const members = type.isUnion() ? type.types : [type]
  const rest = members.filter(member => !isFalsy(checker, member))

  return rest.length > 0 && rest.every(member => isOutcome(checker, member))
}

/** A result, or a promise of one, that cannot also be undefined or falsy. */
export const isAlwaysResult = (
  checker: ts.TypeChecker,
  type: ts.Type
): boolean => {
  const awaited = checker.getAwaitedType(type) ?? type
  const members = awaited.isUnion() ? awaited.types : [awaited]

  return members.every(member => isOutcome(checker, member))
}

// An array or tuple of results, such as what Promise.all resolves with.
const elementsOf = (checker: ts.TypeChecker, type: ts.Type) => {
  if (!checker.isArrayType(type) && !checker.isTupleType(type)) return []

  // SAFETY: array and tuple types are type references.
  return checker.getTypeArguments(type as ts.TypeReference)
}

// What Promise.allSettled wraps each value in: { status: 'fulfilled', value }.
const settledValuesOf = (checker: ts.TypeChecker, type: ts.Type) =>
  (type.isUnion() ? type.types : [type])
    .filter(member => {
      const status = literalOf(checker, member, 'status')

      return status && checker.typeToString(status) === '"fulfilled"'
    })
    .map(member => literalOf(checker, member, 'value'))

/** A result, or a promise of one, or an array of them, settled or not. */
export const settles = (
  checker: ts.TypeChecker,
  type: ts.Type,
  depth = 0
): boolean => {
  if (depth > awaitLimit) return false

  // A type parameter is read through its constraint.
  const resolved = checker.getBaseConstraintOfType(type) ?? type

  if (isResult(checker, resolved)) return true

  const next = [
    ...elementsOf(checker, resolved),
    ...settledValuesOf(checker, resolved),
    checker.getAwaitedType(type)
  ].filter(inner => inner !== undefined && inner !== type)

  return next.some(
    inner => inner !== undefined && settles(checker, inner, depth + 1)
  )
}

/** A promise, or anything else with a then method. */
export const isThenable = (checker: ts.TypeChecker, type: ts.Type): boolean =>
  type.isUnion()
    ? type.types.some(member => isThenable(checker, member))
    : checker.getPropertyOfType(type, 'then') !== undefined
