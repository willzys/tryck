import { getParserServices } from '@typescript-eslint/utils/eslint-utils'

import { createRule } from '../create-rule.ts'
import { genBodyOf } from '../tryck.ts'
import { isThenable, settles } from '../types.ts'

import type { TSESTree } from '@typescript-eslint/utils'

// These use the promise.
const handled = new Set([
  'AssignmentExpression',
  'AwaitExpression',
  'YieldExpression'
])

// .catch(fn) and .then(a, b) handle the rejection, as no-floating-promises
// accepts them.
const catches = (expression: TSESTree.Expression) =>
  expression.type === 'CallExpression' &&
  expression.callee.type === 'MemberExpression' &&
  expression.callee.property.type === 'Identifier' &&
  ((expression.callee.property.name === 'catch' &&
    expression.arguments.length > 0) ||
    (expression.callee.property.name === 'then' &&
      expression.arguments.length > 1))

// void discards the promise on purpose; !, typeof and the others do not.
const floats = (expression: TSESTree.Expression) =>
  !handled.has(expression.type) &&
  !(expression.type === 'UnaryExpression' && expression.operator === 'void') &&
  !catches(expression)

// !promise and typeof promise compute a value and let the promise float.
const operandOf = (expression: TSESTree.Expression) =>
  expression.type === 'UnaryExpression' ? expression.argument : expression

export const noFloatingInGen = createRule({
  create: context => {
    const services = getParserServices(context)
    const checker = services.program.getTypeChecker()

    return {
      ExpressionStatement: statement => {
        const { expression } = statement

        if (!floats(expression) || !genBodyOf(context, statement)) return

        const type = services.getTypeAtLocation(operandOf(expression))

        // must-use-result reports a promise of a result.
        if (!isThenable(checker, type) || settles(checker, type)) return

        context.report({ messageId: 'floating', node: statement })
      }
    }
  },
  defaultOptions: [],
  meta: {
    docs: {
      description:
        'Disallow a promise inside gen that is neither awaited, yielded nor collected'
    },
    messages: {
      floating:
        'tryck: this promise runs on its own inside gen, and its rejection reaches nobody; await it, or start it inside all'
    },
    schema: [],
    type: 'problem'
  },
  name: 'no-floating-in-gen'
})
