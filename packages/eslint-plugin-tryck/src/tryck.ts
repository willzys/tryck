import { findVariable } from '@typescript-eslint/utils/ast-utils'

import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

type Context = Readonly<TSESLint.RuleContext<string, readonly unknown[]>>

type Callee = TSESTree.CallExpression['callee']

const fromTryck = (definition: TSESLint.Scope.Definition | undefined) =>
  definition?.type === 'ImportBinding' &&
  definition.parent.type === 'ImportDeclaration' &&
  definition.parent.source.value === 'tryck'
    ? definition.node
    : undefined

const importOf = (context: Context, identifier: TSESTree.Identifier) => {
  const scope = context.sourceCode.getScope(identifier)

  return fromTryck(findVariable(scope, identifier)?.defs[0])
}

const importedName = (specifier: TSESTree.ImportSpecifier) =>
  specifier.imported.type === 'Identifier'
    ? specifier.imported.name
    : specifier.imported.value

const isNamed = (
  context: Context,
  callee: TSESTree.Identifier,
  name: string
) => {
  const specifier = importOf(context, callee)

  return (
    specifier?.type === 'ImportSpecifier' && importedName(specifier) === name
  )
}

const isFromNamespace = (
  context: Context,
  callee: TSESTree.MemberExpression,
  name: string
) =>
  callee.object.type === 'Identifier' &&
  callee.property.type === 'Identifier' &&
  callee.property.name === name &&
  importOf(context, callee.object)?.type === 'ImportNamespaceSpecifier'

/**
 * Whether a callee is the given export of tryck: imported by name, under
 * another name, or read from a namespace import.
 */
export const isExport = (context: Context, callee: Callee, name: string) => {
  if (callee.type === 'Identifier') return isNamed(context, callee, name)

  return (
    callee.type === 'MemberExpression' && isFromNamespace(context, callee, name)
  )
}

type Body = TSESTree.FunctionExpression

const enclosing = (node: TSESTree.Node): TSESTree.Node | undefined => {
  let current = node.parent

  while (
    current &&
    current.type !== 'FunctionExpression' &&
    current.type !== 'FunctionDeclaration' &&
    current.type !== 'ArrowFunctionExpression'
  ) {
    current = current.parent
  }

  return current
}

/** The generator passed to gen that directly contains the node, if any. */
export const genBodyOf = (
  context: Context,
  node: TSESTree.Node
): Body | undefined => {
  const body = enclosing(node)

  return body?.type === 'FunctionExpression' &&
    body.generator &&
    body.parent.type === 'CallExpression' &&
    body.parent.arguments[0] === body &&
    isExport(context, body.parent.callee, 'gen')
    ? body
    : undefined
}
