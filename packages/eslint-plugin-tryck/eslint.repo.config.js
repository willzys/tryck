// Runs the plugin on tryck itself, from the root of the repository.

import parser from '@typescript-eslint/parser'

import tryck from './dist/index.js'

export default [
  {
    files: ['src/**/*.ts', 'tests/**/*.ts'],
    ignores: ['tests/compat/**', 'packages/**'],
    languageOptions: {
      parser,
      parserOptions: { projectService: true }
    },
    ...tryck.configs.recommended
  }
]
