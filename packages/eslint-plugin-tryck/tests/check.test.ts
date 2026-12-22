import { describe, expect, test } from 'bun:test'

import ts from 'typescript'

import { droppedMessage, findDropped } from '../src/check.ts'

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

describe('findDropped', () => {
  test('finds results dropped from another file, awaited or not', () => {
    const dropped = findDropped(programOf('tsconfig.json'))

    expect(
      dropped.map(({ column, file, line }) => ({
        column,
        file: file.slice(fixtures.length),
        line
      }))
    ).toEqual([
      { column: 3, file: 'route.ts', line: 6 },
      { column: 3, file: 'route.ts', line: 7 }
    ])
  })

  test('skips files outside the project, such as tryck itself', () => {
    expect(findDropped(programOf('clean.json'))).toEqual([])
  })
})

describe('tryck-check', () => {
  test('lists each dropped result and exits with 1', () => {
    const { code, out } = cli('-p', 'tests/fixtures/check/tsconfig.json')

    expect(code).toBe(1)
    expect(out).toContain(
      `tests/fixtures/check/route.ts:6:3  tryck(must-use-result): ${droppedMessage}`
    )
    expect(out.trim().split('\n')).toHaveLength(2)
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
    expect(out.trim().split('\n')).toHaveLength(2)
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

  test('exits with 2 and shows the usage on arguments it does not take', () => {
    expect(cli('-p')).toEqual({
      code: 2,
      out: 'Usage: tryck-check [-p tsconfig.json | --project <dir>]\n'
    })
    expect(cli('--fix').code).toBe(2)
  })
})
