import { getParserServices } from '@typescript-eslint/utils/eslint-utils'

import { ignoredCallbacks, messages, unreadCallback } from '../checks.ts'
import { createRule } from '../create-rule.ts'
import { genBodyOf } from '../tryck.ts'
import { isThenable, settles } from '../types.ts'

import type {
  ParserServicesWithTypeInformation,
  TSESLint,
  TSESTree
} from '@typescript-eslint/utils'

type Caller =
  | TSESTree.CallExpression
  | TSESTree.JSXExpressionContainer
  | TSESTree.NewExpression

// x = result keeps the result, even though the statement has its type.
const keeps = (expression: TSESTree.Expression) =>
  expression.type === 'AssignmentExpression'

// Each part of a, b is a value of its own, and only the last one is typed as
// the statement.
const partsOf = (expression: TSESTree.Expression) =>
  expression.type === 'SequenceExpression'
    ? expression.expressions
    : [expression]

// These take a prefix without parentheses.
const bare = new Set(['AwaitExpression', 'CallExpression', 'Identifier'])

type Suggestions = TSESLint.ReportSuggestionArray<'discard' | 'unwrap'>

const suggestionsFor = (
  context: Parameters<typeof genBodyOf>[0],
  part: TSESTree.Expression,
  isPromise: boolean
): Suggestions => {
  if (part.parent.type !== 'ExpressionStatement' || !bare.has(part.type)) {
    return []
  }

  const unwraps = isPromise ? 'yield* await' : 'yield*'

  const unwrap: Suggestions = [
    {
      data: { unwraps },
      fix: fixer => fixer.insertTextBefore(part, `${unwraps} `),
      messageId: 'unwrap'
    }
  ]

  const discard: Suggestions = [
    {
      fix: fixer => fixer.insertTextBefore(part, 'void '),
      messageId: 'discard'
    }
  ]

  const body = genBodyOf(context, part)

  // Only an async gen can await.
  const canUnwrap = body && (body.async || !isPromise)

  return canUnwrap ? [...unwrap, ...discard] : discard
}

// The callbacks of a call that lose a result, and why.
const lostIn = (
  services: ParserServicesWithTypeInformation,
  caller: Caller
) => {
  const checker = services.program.getTypeChecker()
  const node = services.esTreeNodeToTSNodeMap.get(caller)
  const unread = unreadCallback(checker, node)

  return [
    ...ignoredCallbacks(checker, node).map(argument => ({
      argument,
      messageId: 'ignored' as const
    })),
    ...(unread ? [{ argument: unread, messageId: 'unread' as const }] : [])
  ]
}

export const mustUseResult = createRule({
  create: context => {
    const services = getParserServices(context)
    const checker = services.program.getTypeChecker()

    const reportCallbacks = (caller: Caller) => {
      for (const { argument, messageId } of lostIn(services, caller)) {
        context.report({
          messageId,
          node: services.tsNodeToESTreeNodeMap.get(argument) ?? caller
        })
      }
    }

    const reportDropped = (part: TSESTree.Expression) => {
      const type = services.getTypeAtLocation(part)

      if (keeps(part) || !settles(checker, type)) return

      context.report({
        messageId: 'dropped',
        node: part,
        suggest: suggestionsFor(context, part, isThenable(checker, type))
      })
    }

    return {
      CallExpression: reportCallbacks,
      ExpressionStatement: ({ expression }) => {
        for (const part of partsOf(expression)) reportDropped(part)
      },
      JSXExpressionContainer: reportCallbacks,
      NewExpression: reportCallbacks
    }
  },
  defaultOptions: [],
  meta: {
    docs: {
      description:
        'Require every Result, or promise of one, to be used, so an Err cannot vanish'
    },
    hasSuggestions: true,
    messages: {
      discard: 'Discard it on purpose with void',
      dropped: messages.dropped,
      ignored: messages.ignored,
      unread: messages.unread,
      unwrap: 'Unwrap it with {{unwraps}}'
    },
    schema: [],
    type: 'problem'
  },
  name: 'must-use-result'
})
