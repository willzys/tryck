import { getParserServices } from '@typescript-eslint/utils/eslint-utils'

import { droppedMessage } from '../check.ts'
import { createRule } from '../create-rule.ts'
import { settles } from '../types.ts'

import type { TSESTree } from '@typescript-eslint/utils'

// x = result keeps the result, even though the statement has its type.
const keeps = (expression: TSESTree.Expression) =>
  expression.type === 'AssignmentExpression'

// Each part of a, b is a value of its own, and only the last one is typed as
// the statement.
const partsOf = (expression: TSESTree.Expression) =>
  expression.type === 'SequenceExpression'
    ? expression.expressions
    : [expression]

export const mustUseResult = createRule({
  create: context => {
    const services = getParserServices(context)
    const checker = services.program.getTypeChecker()

    return {
      ExpressionStatement: statement => {
        for (const part of partsOf(statement.expression)) {
          if (keeps(part)) continue

          if (settles(checker, services.getTypeAtLocation(part))) {
            context.report({ messageId: 'dropped', node: part })
          }
        }
      }
    }
  },
  defaultOptions: [],
  meta: {
    docs: {
      description:
        'Require every Result, or promise of one, to be used, so an Err cannot vanish'
    },
    messages: {
      dropped: droppedMessage
    },
    schema: [],
    type: 'problem'
  },
  name: 'must-use-result'
})
