import { getParserServices } from '@typescript-eslint/utils/eslint-utils'

import { committingCallbacks, messages } from '../checks.ts'
import { createRule } from '../create-rule.ts'

export const noResultInTransaction = createRule({
  create: context => {
    const services = getParserServices(context)
    const checker = services.program.getTypeChecker()

    return {
      CallExpression: call => {
        const node = services.esTreeNodeToTSNodeMap.get(call)

        for (const argument of committingCallbacks(checker, node)) {
          context.report({
            messageId: 'commits',
            node: services.tsNodeToESTreeNodeMap.get(argument) ?? call
          })
        }
      }
    }
  },
  defaultOptions: [],
  meta: {
    docs: {
      description:
        'Disallow returning a Result from a transaction callback, where an Err commits'
    },
    messages: { commits: messages.commits },
    schema: [],
    type: 'problem'
  },
  name: 'no-result-in-transaction'
})
