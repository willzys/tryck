import { getParserServices } from '@typescript-eslint/utils/eslint-utils'

import { alwaysTrue, messages } from '../checks.ts'
import { createRule } from '../create-rule.ts'

import type { TSESTree } from '@typescript-eslint/utils'

export const noResultInCondition = createRule({
  create: context => {
    const services = getParserServices(context)
    const checker = services.program.getTypeChecker()

    const check = (node: TSESTree.Node) => {
      const condition = alwaysTrue(
        checker,
        services.esTreeNodeToTSNodeMap.get(node)
      )

      if (!condition) return

      context.report({
        messageId: 'always',
        node: services.tsNodeToESTreeNodeMap.get(condition) ?? node
      })
    }

    return {
      ConditionalExpression: check,
      DoWhileStatement: check,
      ForStatement: check,
      IfStatement: check,
      LogicalExpression: check,
      UnaryExpression: check,
      WhileStatement: check
    }
  },
  defaultOptions: [],
  meta: {
    docs: {
      description:
        'Disallow a Result as a condition, which holds for an Err as it does for an Ok'
    },
    messages: { always: messages.always },
    schema: [],
    type: 'problem'
  },
  name: 'no-result-in-condition'
})
