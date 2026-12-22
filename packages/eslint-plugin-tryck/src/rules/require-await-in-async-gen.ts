import { isParenthesized } from '@typescript-eslint/utils/ast-utils'
import { getParserServices } from '@typescript-eslint/utils/eslint-utils'

import { createRule } from '../create-rule.ts'
import { genBodyOf } from '../tryck.ts'
import { isThenable } from '../types.ts'

import type { TSESTree } from '@typescript-eslint/utils'

// await binds tighter than these, so they need parentheses after it.
const bare = new Set([
  'CallExpression',
  'Identifier',
  'MemberExpression',
  'ThisExpression'
])

const awaited = (argument: TSESTree.Expression, text: string) =>
  bare.has(argument.type) ? `await ${text}` : `await (${text})`

export const requireAwaitInAsyncGen = createRule({
  create: context => {
    const services = getParserServices(context)
    const checker = services.program.getTypeChecker()

    return {
      YieldExpression: node => {
        const { argument } = node

        if (!node.delegate || !argument) return

        if (!genBodyOf(context, node)?.async) return

        if (!isThenable(checker, services.getTypeAtLocation(argument))) return

        const { sourceCode } = context

        const open = isParenthesized(argument, sourceCode)
          ? sourceCode.getTokenBefore(argument)
          : null

        context.report({
          fix: fixer =>
            open
              ? fixer.insertTextBefore(open, 'await ')
              : fixer.replaceText(
                  argument,
                  awaited(argument, sourceCode.getText(argument))
                ),
          messageId: 'promise',
          node: argument
        })
      }
    }
  },
  defaultOptions: [],
  meta: {
    docs: {
      description:
        'Require await between yield* and a promise of a result in an async gen'
    },
    fixable: 'code',
    messages: {
      promise:
        'tryck: yield* cannot take a promise; write yield* await so the result is unwrapped'
    },
    schema: [],
    type: 'problem'
  },
  name: 'require-await-in-async-gen'
})
