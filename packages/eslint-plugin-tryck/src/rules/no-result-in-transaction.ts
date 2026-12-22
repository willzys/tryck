import { getParserServices } from '@typescript-eslint/utils/eslint-utils'

import { committingCallbacks, messages } from '../checks.ts'
import { createRule } from '../create-rule.ts'

type Options = [{ names?: string[] }]

export const noResultInTransaction = createRule<Options, 'commits'>({
  create: (context, [{ names = [] }]) => {
    const services = getParserServices(context)
    const checker = services.program.getTypeChecker()

    return {
      CallExpression: call => {
        const node = services.esTreeNodeToTSNodeMap.get(call)

        for (const argument of committingCallbacks(checker, node, names)) {
          context.report({
            messageId: 'commits',
            node: services.tsNodeToESTreeNodeMap.get(argument) ?? call
          })
        }
      }
    }
  },
  defaultOptions: [{}],
  meta: {
    docs: {
      description:
        'Disallow returning a Result from a transaction callback, where an Err commits'
    },
    messages: { commits: messages.commits },
    schema: [
      {
        additionalProperties: false,
        properties: {
          names: {
            description:
              'Functions and methods of your own that run a transaction',
            items: { type: 'string' },
            type: 'array'
          }
        },
        type: 'object'
      }
    ],
    type: 'problem'
  },
  name: 'no-result-in-transaction'
})
