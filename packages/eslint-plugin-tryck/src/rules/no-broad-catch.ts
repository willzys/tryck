import { findVariable } from '@typescript-eslint/utils/ast-utils'

import { createRule } from '../create-rule.ts'
import { isExport } from '../tryck.ts'

import type { TSESTree } from '@typescript-eslint/utils'

// What a typo or a lost this throws.
const bugs = new Set(['ReferenceError', 'TypeError'])

// These throw a TypeError for a failure to expect.
const throwsTypeError = new Set(['URL', 'fetch'])

const caughtClass = (entry: TSESTree.CallExpressionArgument) =>
  entry.type === 'ArrayExpression' ? entry.elements[0] : entry

// A callback that does nothing but call fetch or new URL.
const isBareCall = (run: TSESTree.CallExpressionArgument | undefined) =>
  run?.type === 'ArrowFunctionExpression' &&
  (run.body.type === 'CallExpression' || run.body.type === 'NewExpression') &&
  run.body.callee.type === 'Identifier' &&
  throwsTypeError.has(run.body.callee.name)

const problemOf = (name: string, isBare: boolean) => {
  if (name === 'Error') return 'everything'

  return bugs.has(name) && !isBare ? 'bugs' : undefined
}

export const noBroadCatch = createRule({
  create: context => {
    const isGlobal = (identifier: TSESTree.Identifier) => {
      const scope = context.sourceCode.getScope(identifier)

      return !findVariable(scope, identifier)?.defs.length
    }

    const check = (entry: TSESTree.CallExpressionArgument, isBare: boolean) => {
      const caught = caughtClass(entry)

      if (caught?.type !== 'Identifier' || !isGlobal(caught)) return

      const { name } = caught
      const messageId = problemOf(name, isBare)

      if (messageId) context.report({ data: { name }, messageId, node: caught })
    }

    return {
      CallExpression: ({ arguments: [run, ...catches], callee }) => {
        const isCatching =
          isExport(context, callee, 'attempt') ||
          isExport(context, callee, 'safe')

        if (!isCatching) return

        for (const entry of catches) check(entry, isBareCall(run))
      }
    }
  },
  defaultOptions: [],
  meta: {
    docs: {
      description:
        'Disallow catching Error, TypeError or ReferenceError, which turns bugs into expected failures'
    },
    messages: {
      bugs: 'tryck: {{name}} is what a typo or a lost this throws, so catching it hides bugs; catch it around a bare fetch or new URL, or narrow it with when',
      everything:
        'tryck: Error catches every failure, bugs included; name the class you expect, or narrow it with when(Error, test)'
    },
    schema: [],
    type: 'problem'
  },
  name: 'no-broad-catch'
})
