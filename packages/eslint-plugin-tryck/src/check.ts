import ts from 'typescript'

import { settles } from './types.ts'

/** What must-use-result says, in ESLint and in tryck-check alike. */
export const droppedMessage =
  'tryck: this result is dropped, and an Err in it vanishes; return it, yield* it, handle it with match or recover, or discard it on purpose with void'

export interface Dropped {
  readonly column: number
  readonly file: string
  readonly line: number
}

const unwrapped = (expression: ts.Expression): ts.Expression =>
  ts.isParenthesizedExpression(expression)
    ? unwrapped(expression.expression)
    : expression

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

/**
 * Finds every statement of the program's own files whose value is a result,
 * or a promise of one, as must-use-result does, with no ESLint.
 */
export const findDropped = (program: ts.Program): Dropped[] => {
  const checker = program.getTypeChecker()
  const roots = new Set(program.getRootFileNames().map(ts.sys.resolvePath))
  const found: Dropped[] = []

  for (const file of program.getSourceFiles()) {
    if (!roots.has(ts.sys.resolvePath(file.fileName))) continue

    const visit = (node: ts.Node) => {
      const parts = ts.isExpressionStatement(node)
        ? partsOf(node.expression)
        : []

      for (const part of parts) {
        if (!keeps(part) && settles(checker, checker.getTypeAtLocation(part))) {
          const start = file.getLineAndCharacterOfPosition(part.getStart(file))

          found.push({
            column: start.character + 1,
            file: file.fileName,
            line: start.line + 1
          })
        }
      }

      ts.forEachChild(node, visit)
    }

    visit(file)
  }

  return found
}
