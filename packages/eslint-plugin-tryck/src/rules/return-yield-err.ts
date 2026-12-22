import { createRule } from '../create-rule.ts'
import { isExport } from '../tryck.ts'

export const returnYieldErr = createRule({
  create: context => ({
    ExpressionStatement: statement => {
      const { expression } = statement

      if (
        expression.type !== 'YieldExpression' ||
        !expression.delegate ||
        expression.argument?.type !== 'CallExpression' ||
        !isExport(context, expression.argument.callee, 'err')
      ) {
        return
      }

      context.report({
        fix: fixer => fixer.insertTextBefore(statement, 'return '),
        messageId: 'unreturned',
        node: statement
      })
    }
  }),
  defaultOptions: [],
  meta: {
    docs: {
      description:
        'Require return before yield* err(...), so TypeScript narrows what follows'
    },
    fixable: 'code',
    messages: {
      unreturned:
        'tryck: yield* err(...) stops gen, but TypeScript does not know it and narrows nothing after it; write return yield* err(...)'
    },
    schema: [],
    type: 'problem'
  },
  name: 'return-yield-err'
})
