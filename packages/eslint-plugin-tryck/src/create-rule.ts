import { RuleCreator } from '@typescript-eslint/utils/eslint-utils'

export const createRule = RuleCreator(
  name =>
    `https://github.com/willzys/tryck/blob/main/packages/eslint-plugin-tryck/README.md#${name}`
)
