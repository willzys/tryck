#!/usr/bin/env node
// tryck-check: the rules that need types, for projects that lint with oxlint
// or Biome instead of ESLint. Type-checks the project once and reports every
// problem.

import ts from 'typescript'

import { findProblems } from './check.ts'

import type { Problem } from './check.ts'

const { sys } = ts

const usage =
  'Usage: tryck-check [-p tsconfig.json | --project <dir>] [--transaction <name>]...'

// Paths on Windows come back with either slash, and in either case.
const comparable = (file: string) => {
  const forward = file.replaceAll('\\', '/')

  return sys.useCaseSensitiveFileNames ? forward : forward.toLowerCase()
}

const relative = (file: string) => {
  const directory = `${comparable(sys.getCurrentDirectory())}/`

  return comparable(file).startsWith(directory)
    ? file.slice(directory.length)
    : file
}

const configFile = (value: string) => {
  const resolved = sys.resolvePath(value)

  return sys.directoryExists(resolved) ? `${resolved}/tsconfig.json` : resolved
}

interface Options {
  readonly file?: string
  readonly transactions: readonly string[]
}

// Reads flag and value pairs: one -p or --project, a directory meaning its
// tsconfig.json, and any number of --transaction. Returns undefined when the
// arguments are not understood.
const readOptions = (
  args: readonly string[],
  options: Options
): Options | undefined => {
  const [flag, value, ...rest] = args

  if (flag === undefined) return options

  if (!value) return

  if (flag === '--transaction') {
    const transactions = [...options.transactions, value]

    return readOptions(rest, { ...options, transactions })
  }

  return (flag === '-p' || flag === '--project') && !options.file
    ? readOptions(rest, { ...options, file: configFile(value) })
    : undefined
}

const format = (diagnostic: ts.Diagnostic) =>
  ts.formatDiagnostic(diagnostic, {
    getCanonicalFileName: name => name,
    getCurrentDirectory: sys.getCurrentDirectory,
    getNewLine: () => sys.newLine
  })

const parse = (file: string) => {
  const problems: ts.Diagnostic[] = []

  const config = ts.getParsedCommandLineOfConfigFile(
    file,
    {},
    {
      ...sys,
      onUnRecoverableConfigFileDiagnostic: diagnostic => {
        problems.push(diagnostic)
      }
    }
  )

  return { config, problems: [...problems, ...(config?.errors ?? [])] }
}

const programOf = (config: ts.ParsedCommandLine) => {
  const { fileNames, options, projectReferences } = config

  return projectReferences
    ? ts.createProgram({ options, projectReferences, rootNames: fileNames })
    : ts.createProgram({ options, rootNames: fileNames })
}

interface Checked {
  readonly found: readonly Problem[]
  readonly files: number
  readonly problems: readonly ts.Diagnostic[]
}

// Checks a project and every project it references, once each, as a
// solution-style tsconfig with "files": [] and "references" asks.
const checkProject = (
  file: string,
  transactions: readonly string[],
  seen: Set<string>
): Checked => {
  if (seen.has(comparable(file))) return { files: 0, found: [], problems: [] }

  seen.add(comparable(file))

  const { config, problems } = parse(file)

  if (!config || problems.length > 0) {
    return { files: 0, found: [], problems }
  }

  const own =
    config.fileNames.length === 0
      ? []
      : findProblems(programOf(config), transactions)

  const referenced = (config.projectReferences ?? []).map(reference =>
    checkProject(ts.resolveProjectReferencePath(reference), transactions, seen)
  )

  return {
    files:
      config.fileNames.length +
      referenced.reduce((total, checked) => total + checked.files, 0),
    found: [...own, ...referenced.flatMap(checked => checked.found)],
    problems: referenced.flatMap(checked => checked.problems)
  }
}

// Returns the exit code: 0 when it finds nothing, 1 when it finds a problem,
// 2 when the project cannot be read or has no files.
const run = () => {
  const options = readOptions(sys.args, { transactions: [] })

  if (!options) {
    sys.write(`${usage}${sys.newLine}`)

    return 2
  }

  const { file: target = sys.resolvePath('tsconfig.json'), transactions } =
    options

  const { files, found, problems } = checkProject(
    target,
    transactions,
    new Set()
  )

  for (const diagnostic of problems) sys.write(format(diagnostic))

  if (problems.length > 0) return 2

  if (files === 0) {
    sys.write(
      `tryck-check: ${relative(target)} has no files to check; pass the tsconfig that lists your sources with -p${sys.newLine}`
    )

    return 2
  }

  for (const { column, file, line, message, rule } of found) {
    sys.write(
      `${relative(file)}:${line}:${column}  tryck(${rule}): ${message}${sys.newLine}`
    )
  }

  return found.length === 0 ? 0 : 1
}

sys.exit(run())
