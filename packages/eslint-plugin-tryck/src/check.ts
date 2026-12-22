import ts from 'typescript'

import {
  alwaysTrue,
  committingCallbacks,
  ignoredCallbacks,
  messages,
  unreadCallback,
  unwrapped
} from './checks.ts'
import { settles } from './types.ts'

export interface Problem {
  readonly column: number
  readonly file: string
  readonly line: number
  readonly message: string
  readonly rule: string
}

interface Finding {
  readonly message: string
  readonly node: ts.Node
  readonly rule: string
}

// x = result keeps the result, even though the statement has its type.
const keeps = (expression: ts.Expression) => {
  const inner = unwrapped(expression)

  return (
    ts.isBinaryExpression(inner) &&
    inner.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
    inner.operatorToken.kind <= ts.SyntaxKind.LastAssignment
  )
}

// Each part of a, b is a value of its own, as in must-use-result.
const partsOf = (expression: ts.Expression): ts.Expression[] => {
  const inner = unwrapped(expression)

  return ts.isBinaryExpression(inner) &&
    inner.operatorToken.kind === ts.SyntaxKind.CommaToken
    ? [...partsOf(inner.left), ...partsOf(inner.right)]
    : [expression]
}

const droppedParts = (checker: ts.TypeChecker, node: ts.Node) => {
  if (!ts.isExpressionStatement(node)) return []

  return partsOf(node.expression).filter(
    part => !keeps(part) && settles(checker, checker.getTypeAtLocation(part))
  )
}

const resultFindings = (checker: ts.TypeChecker, node: ts.Node) => {
  const unread = unreadCallback(checker, node)

  return [
    ...droppedParts(checker, node).map(part => ({
      message: messages.dropped,
      node: part
    })),
    ...ignoredCallbacks(checker, node).map(argument => ({
      message: messages.ignored,
      node: argument
    })),
    ...(unread ? [{ message: messages.unread, node: unread }] : [])
  ].map(finding => ({ ...finding, rule: 'must-use-result' }))
}

const findingsAt = (
  checker: ts.TypeChecker,
  node: ts.Node,
  transactions: readonly string[]
): Finding[] => {
  const condition = alwaysTrue(checker, node)

  return [
    ...resultFindings(checker, node),
    ...committingCallbacks(checker, node, transactions).map(argument => ({
      message: messages.commits,
      node: argument,
      rule: 'no-result-in-transaction'
    })),
    ...(condition
      ? [
          {
            message: messages.always,
            node: condition,
            rule: 'no-result-in-condition'
          }
        ]
      : [])
  ]
}

/**
 * Runs the rules that need types on the program's own files, with no ESLint.
 * Transactions names the project's own transaction functions.
 */
export const findProblems = (
  program: ts.Program,
  transactions: readonly string[] = []
): Problem[] => {
  const checker = program.getTypeChecker()
  const roots = new Set(program.getRootFileNames().map(ts.sys.resolvePath))
  const found: Problem[] = []

  for (const file of program.getSourceFiles()) {
    if (!roots.has(ts.sys.resolvePath(file.fileName))) continue

    const visit = (visited: ts.Node) => {
      for (const { message, node, rule } of findingsAt(
        checker,
        visited,
        transactions
      )) {
        const start = file.getLineAndCharacterOfPosition(node.getStart(file))

        found.push({
          column: start.character + 1,
          file: file.fileName,
          line: start.line + 1,
          message,
          rule
        })
      }

      ts.forEachChild(visited, visit)
    }

    visit(file)
  }

  return found
}
