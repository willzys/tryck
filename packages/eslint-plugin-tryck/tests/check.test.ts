import { describe, expect, test } from 'bun:test'

import ts from 'typescript'

import { findProblems } from '../src/check.ts'
import { messages } from '../src/checks.ts'

const fixtures = new URL('fixtures/check/', import.meta.url).pathname

const programOf = (config: string) => {
  const parsed = ts.getParsedCommandLineOfConfigFile(
    `${fixtures}${config}`,
    {},
    { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => null }
  )

  if (!parsed) throw new Error(`cannot read ${config}`)

  return ts.createProgram({
    options: parsed.options,
    rootNames: parsed.fileNames
  })
}

const cli = (...args: string[]) => {
  const run = Bun.spawnSync(['bun', 'src/cli.ts', ...args], {
    cwd: new URL('..', import.meta.url).pathname
  })

  return { code: run.exitCode, out: run.stdout.toString() }
}

describe('findProblems', () => {
  test('finds results dropped from another file, awaited or not', () => {
    const dropped = findProblems(programOf('tsconfig.json'))

    expect(
      dropped.map(({ column, file, line, rule }) => ({
        column,
        file: file.slice(fixtures.length),
        line,
        rule
      }))
    ).toEqual([
      { column: 3, file: 'route.ts', line: 6, rule: 'must-use-result' },
      { column: 3, file: 'route.ts', line: 7, rule: 'must-use-result' },
      { column: 42, file: 'button.tsx', line: 13, rule: 'must-use-result' },
      {
        column: 22,
        file: 'button.tsx',
        line: 23,
        rule: 'no-result-in-condition'
      }
    ])
  })

  test('skips files outside the project, such as tryck itself', () => {
    expect(findProblems(programOf('clean.json'))).toEqual([])
  })
})

describe('tryck-check', () => {
  test('lists each dropped result and exits with 1', () => {
    const { code, out } = cli('-p', 'tests/fixtures/check/tsconfig.json')

    expect(code).toBe(1)
    expect(out).toContain(
      `tests/fixtures/check/route.ts:6:3  tryck(must-use-result): ${messages.dropped}`
    )
    expect(out.trim().split('\n')).toHaveLength(4)
  })

  test('exits with 0 when every result is used', () => {
    expect(cli('-p', 'tests/fixtures/check/clean.json')).toEqual({
      code: 0,
      out: ''
    })
  })

  test('follows the references of a solution-style tsconfig', () => {
    const { code, out } = cli('-p', 'tests/fixtures/check/solution.json')

    expect(code).toBe(1)
    expect(out.trim().split('\n')).toHaveLength(4)
  })

  test('exits with 2 when the project has no files', () => {
    const { code, out } = cli('-p', 'tests/fixtures/check/empty.json')

    expect(code).toBe(2)
    expect(out).toContain('is empty')
  })

  test('exits with 2 when the project cannot be read', () => {
    expect(cli('-p', 'tests/fixtures/check/missing.json').code).toBe(2)
  })
})

describe('tryck-check arguments', () => {
  test('takes a directory, as tsc does', () => {
    expect(cli('--project', 'tests/fixtures/check').code).toBe(1)
  })

  test('takes the names of the project’s own transaction helpers', () => {
    const project = ['--project', 'tests/fixtures/check/helper.json']

    expect(cli(...project)).toEqual({ code: 0, out: '' })

    const { code, out } = cli(
      '--transaction',
      'inTx',
      ...project,
      '--transaction',
      'other'
    )

    expect(code).toBe(1)
    expect(out).toContain('helper.ts:5:43  tryck(no-result-in-transaction)')
    expect(cli('--transaction').code).toBe(2)
  })

  test('exits with 2 and shows the usage on arguments it does not take', () => {
    expect(cli('-p')).toEqual({
      code: 2,
      out: 'Usage: tryck-check [-p tsconfig.json | --project <dir>] [--transaction <name>]...\n'
    })
    expect(cli('--fix').code).toBe(2)
  })
})
