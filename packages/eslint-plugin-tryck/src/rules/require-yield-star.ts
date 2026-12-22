import { createRule } from '../create-rule.ts'
import { genBodyOf } from '../tryck.ts'

export const requireYieldStar = createRule({
  create: context => ({
    YieldExpression: node => {
      if (node.delegate || !genBodyOf(context, node)) return

      // A bare yield has nothing to unwrap, so yield* would not parse.
      context.report({
        messageId: 'plain',
        node,
        suggest:
          node.argument === null
            ? []
            : [
                {
                  fix: fixer =>
                    fixer.replaceTextRange(
                      [node.range[0], node.range[0] + 'yield'.length],
                      'yield*'
                    ),
                  messageId: 'star'
                }
              ]
      })
    }
  }),
  defaultOptions: [],
  meta: {
    docs: {
      description:
        'Require yield* inside gen, where a plain yield neither unwraps a result nor stops at an Err'
    },
    hasSuggestions: true,
    messages: {
      plain:
        'tryck: a plain yield inside gen throws at runtime; write yield* to unwrap the result',
      star: 'Write yield*'
    },
    schema: [],
    type: 'problem'
  },
  name: 'require-yield-star'
})
