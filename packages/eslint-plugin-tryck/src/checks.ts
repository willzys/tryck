import ts from 'typescript'

import { isAlwaysResult, settles } from './types.ts'

// Each check reads the TypeScript tree, so the ESLint rules and tryck-check
// share it.

/** What each typed rule says, in ESLint and in tryck-check alike. */
export const messages = {
  always:
    'tryck: a result is an object, so this condition holds for an Err too; read .ok, or handle it with match',
  commits:
    'tryck: an Err returned here does not throw, so the transaction commits; use unwrap inside the callback and attempt around the transaction',
  dropped:
    'tryck: this result is dropped, and an Err in it vanishes; return it, yield* it, handle it with match or recover, or discard it on purpose with void',
  ignored:
    'tryck: the caller ignores what this callback returns, so an Err in it vanishes; handle the result inside the callback, or discard it on purpose with void',
  unread:
    'tryck: this then callback takes no parameter, so an Err reaches it unseen; take the result and handle it, or discard the whole chain on purpose with void'
}

export const unwrapped = (expression: ts.Expression): ts.Expression =>
  ts.isParenthesizedExpression(expression)
    ? unwrapped(expression.expression)
    : expression

const returnsResult = (checker: ts.TypeChecker, argument: ts.Expression) =>
  checker
    .getTypeAtLocation(argument)
    .getCallSignatures()
    .some(signature => settles(checker, signature.getReturnType()))

// The DOM types their callback as a string or any function.
const timers = new Set([
  'queueMicrotask',
  'setImmediate',
  'setInterval',
  'setTimeout'
])

const isTimerCallback = (argument: ts.Expression) => {
  const { parent } = argument

  return (
    ts.isCallExpression(parent) &&
    parent.arguments[0] === argument &&
    ts.isIdentifier(parent.expression) &&
    timers.has(parent.expression.text)
  )
}

const expectsVoid = (checker: ts.TypeChecker, argument: ts.Expression) => {
  const expected = checker.getContextualType(argument)

  const signatures = expected
    ? checker.getNonNullableType(expected).getCallSignatures()
    : []

  return (
    signatures.length > 0 &&
    signatures.every(
      signature => checker.typeToString(signature.getReturnType()) === 'void'
    )
  )
}

const argumentsOf = (node: ts.Node): readonly ts.Expression[] => {
  if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
    return node.arguments ?? []
  }

  return ts.isJsxExpression(node) && node.expression ? [node.expression] : []
}

/** Callbacks that return a result to a caller that takes nothing back. */
export const ignoredCallbacks = (checker: ts.TypeChecker, node: ts.Node) =>
  argumentsOf(node).filter(
    argument =>
      returnsResult(checker, argument) &&
      (isTimerCallback(argument) || expectsVoid(checker, argument))
  )

const isThenCall = (
  node: ts.Node
): node is ts.CallExpression & { expression: ts.PropertyAccessExpression } =>
  ts.isCallExpression(node) &&
  ts.isPropertyAccessExpression(node.expression) &&
  node.expression.name.text === 'then'

const takesNothing = (checker: ts.TypeChecker, argument: ts.Expression) => {
  const signatures = checker.getTypeAtLocation(argument).getCallSignatures()

  return (
    signatures.length > 0 &&
    signatures.every(signature => signature.getParameters().length === 0)
  )
}

/**
 * The callback of call().then(run) that cannot see the result it follows. A
 * promise kept in a variable can be read elsewhere, so it is left alone.
 */
export const unreadCallback = (checker: ts.TypeChecker, node: ts.Node) => {
  if (!isThenCall(node) || ts.isVoidExpression(node.parent)) return

  const [run] = node.arguments
  const promise = unwrapped(node.expression.expression)

  if (!ts.isCallExpression(promise)) return

  const awaited = checker.getTypeAtLocation(promise)

  return run && takesNothing(checker, run) && settles(checker, awaited)
    ? run
    : undefined
}

const shortCircuits = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken
])

const isShortCircuit = (node: ts.Node): node is ts.BinaryExpression =>
  ts.isBinaryExpression(node) && shortCircuits.has(node.operatorToken.kind)

// The left side of a && b is a condition of its own, checked on its own.
const lastOperand = (expression: ts.Expression): ts.Expression => {
  const inner = unwrapped(expression)

  return isShortCircuit(inner) ? lastOperand(inner.right) : inner
}

const testOf = (node: ts.Node) => {
  if (
    ts.isIfStatement(node) ||
    ts.isWhileStatement(node) ||
    ts.isDoStatement(node)
  ) {
    return node.expression
  }

  return ts.isConditionalExpression(node) || ts.isForStatement(node)
    ? node.condition
    : undefined
}

const conditionOf = (node: ts.Node) => {
  if (isShortCircuit(node)) return lastOperand(node.left)

  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.ExclamationToken
  ) {
    return lastOperand(node.operand)
  }

  const test = testOf(node)

  return test && lastOperand(test)
}

/** The condition of a node, when it is a result and so always holds. */
export const alwaysTrue = (checker: ts.TypeChecker, node: ts.Node) => {
  const condition = conditionOf(node)

  return condition &&
    isAlwaysResult(checker, checker.getTypeAtLocation(condition))
    ? condition
    : undefined
}

// The names the common libraries give it, and the helpers around them.
const transactions = new Set([
  '$transaction',
  'runInTransaction',
  'runTransaction',
  'transaction',
  'transactional',
  'withTransaction'
])

const calleeName = (callee: ts.Expression) => {
  if (ts.isIdentifier(callee)) return callee.text

  return ts.isPropertyAccessExpression(callee) ? callee.name.text : undefined
}

const isNamedTransaction = (
  callee: ts.Expression,
  names: readonly string[]
) => {
  const name = calleeName(callee)

  if (name === undefined) return false

  // begin alone is too common a name for a function: only sql.begin counts.
  return (
    transactions.has(name) ||
    names.includes(name) ||
    (name === 'begin' && ts.isPropertyAccessExpression(callee))
  )
}

// db.transaction(run), or db.transaction().execute(run) as in Kysely.
const isTransaction = (
  { expression }: ts.CallExpression,
  names: readonly string[]
) =>
  isNamedTransaction(expression, names) ||
  (ts.isPropertyAccessExpression(expression) &&
    expression.name.text === 'execute' &&
    ts.isCallExpression(expression.expression) &&
    isNamedTransaction(expression.expression.expression, names))

// A helper declared to take a callback of a result knows what an Err is, and
// can roll back on it. One that takes a callback of any T cannot.
const expectsResult = (
  checker: ts.TypeChecker,
  call: ts.CallExpression,
  index: number
) => {
  const declaration = checker.getResolvedSignature(call)?.getDeclaration()
  const parameter = declaration?.parameters[index]

  return (
    parameter !== undefined &&
    checker
      .getNonNullableType(checker.getTypeAtLocation(parameter))
      .getCallSignatures()
      .some(signature => settles(checker, signature.getReturnType()))
  )
}

/**
 * Transaction callbacks that return a result, whose Err would commit. Names
 * adds the project's own transaction functions to the known ones.
 */
export const committingCallbacks = (
  checker: ts.TypeChecker,
  node: ts.Node,
  names: readonly string[]
) =>
  ts.isCallExpression(node) && isTransaction(node, names)
    ? node.arguments.filter(
        (argument, index) =>
          returnsResult(checker, argument) &&
          !expectsResult(checker, node, index)
      )
    : []
