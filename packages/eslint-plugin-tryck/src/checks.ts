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
    'tryck: the caller ignores what this callback returns, so an Err in it vanishes; handle the result inside the callback, or discard it on purpose with void'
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

const transactions = new Set(['$transaction', 'begin', 'transaction'])

const isTransactionMethod = (callee: ts.Expression) =>
  ts.isPropertyAccessExpression(callee) && transactions.has(callee.name.text)

// db.transaction(run), or db.transaction().execute(run) as in Kysely.
const isTransaction = ({ expression }: ts.CallExpression) =>
  isTransactionMethod(expression) ||
  (ts.isPropertyAccessExpression(expression) &&
    expression.name.text === 'execute' &&
    ts.isCallExpression(expression.expression) &&
    isTransactionMethod(expression.expression.expression))

/** Transaction callbacks that return a result, whose Err would commit. */
export const committingCallbacks = (checker: ts.TypeChecker, node: ts.Node) =>
  ts.isCallExpression(node) && isTransaction(node)
    ? node.arguments.filter(argument => returnsResult(checker, argument))
    : []
