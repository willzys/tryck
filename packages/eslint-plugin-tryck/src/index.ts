import { mustUseResult } from './rules/must-use-result.ts'
import { noBroadCatch } from './rules/no-broad-catch.ts'
import { noFloatingInGen } from './rules/no-floating-in-gen.ts'
import { noResultInCondition } from './rules/no-result-in-condition.ts'
import { noResultInTransaction } from './rules/no-result-in-transaction.ts'
import { requireAwaitInAsyncGen } from './rules/require-await-in-async-gen.ts'
import { requireYieldStar } from './rules/require-yield-star.ts'
import { returnYieldErr } from './rules/return-yield-err.ts'

import type { TSESLint } from '@typescript-eslint/utils'

const rules = {
  'must-use-result': mustUseResult,
  'no-broad-catch': noBroadCatch,
  'no-floating-in-gen': noFloatingInGen,
  'no-result-in-condition': noResultInCondition,
  'no-result-in-transaction': noResultInTransaction,
  'require-await-in-async-gen': requireAwaitInAsyncGen,
  'require-yield-star': requireYieldStar,
  'return-yield-err': returnYieldErr
}

const plugin = {
  meta: { name: 'eslint-plugin-tryck', version: '0.1.0' },
  rules
}

const recommended: TSESLint.FlatConfig.Config = {
  plugins: { tryck: plugin },
  rules: {
    'tryck/must-use-result': 'error',
    'tryck/no-broad-catch': 'error',
    'tryck/no-floating-in-gen': 'error',
    'tryck/no-result-in-condition': 'error',
    'tryck/no-result-in-transaction': 'error',
    'tryck/require-await-in-async-gen': 'error',
    'tryck/require-yield-star': 'error',
    'tryck/return-yield-err': 'error'
  }
}

export default { ...plugin, configs: { recommended } }
