#!/usr/bin/env node
// tryck-check: must-use-result for projects that lint with oxlint or Biome
// instead of ESLint. Type-checks the project once and reports every dropped
// result. Usage: tryck-check [-p tsconfig.json | --project dir]

import ts from 'typescript'

import { droppedMessage, findDropped } from './check.ts'

import type { Dropped } from './check.ts'

const { sys } = ts

const usage = 'Usage: tryck-check [-p tsconfig.json | --project <dir>]'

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

// The tsconfig named by -p or --project, a directory meaning its tsconfig.json.
// Returns a message instead when the arguments are not understood.
const projectFile = (args: readonly string[]) => {
  if (args.length === 0) return { file: sys.resolvePath('tsconfig.json') }

  const [flag, value, ...rest] = args

  if ((flag !== '-p' && flag !== '--project') || !value || rest.length > 0) {
    return { problem: usage }
  }

  const resolved = sys.resolvePath(value)

  return {
    file: sys.directoryExists(resolved) ? `${resolved}/tsconfig.json` : resolved
  }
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
  readonly dropped: readonly Dropped[]
  readonly files: number
  readonly problems: readonly ts.Diagnostic[]
}

// Checks a project and every project it references, once each, as a
// solution-style tsconfig with "files": [] and "references" asks.
const checkProject = (file: string, seen: Set<string>): Checked => {
  if (seen.has(comparable(file))) return { dropped: [], files: 0, problems: [] }

  seen.add(comparable(file))

  const { config, problems } = parse(file)

  if (!config || problems.length > 0) {
    return { dropped: [], files: 0, problems }
  }

  const own =
    config.fileNames.length === 0 ? [] : findDropped(programOf(config))

  const referenced = (config.projectReferences ?? []).map(reference =>
    checkProject(ts.resolveProjectReferencePath(reference), seen)
  )

  return {
    dropped: [...own, ...referenced.flatMap(checked => checked.dropped)],
    files:
      config.fileNames.length +
      referenced.reduce((total, checked) => total + checked.files, 0),
    problems: referenced.flatMap(checked => checked.problems)
  }
}

// Returns the exit code: 0 when every result is used, 1 when one is dropped,
// 2 when the project cannot be read or has no files.
const run = () => {
  const target = projectFile(sys.args)

  if (!('file' in target)) {
    sys.write(`${target.problem}${sys.newLine}`)

    return 2
  }

  const { dropped, files, problems } = checkProject(target.file, new Set())

  for (const diagnostic of problems) sys.write(format(diagnostic))

  if (problems.length > 0) return 2

  if (files === 0) {
    sys.write(
      `tryck-check: ${relative(target.file)} has no files to check; pass the tsconfig that lists your sources with -p${sys.newLine}`
    )

    return 2
  }

  for (const { column, file, line } of dropped) {
    sys.write(
      `${relative(file)}:${line}:${column}  tryck(must-use-result): ${droppedMessage}${sys.newLine}`
    )
  }

  return dropped.length === 0 ? 0 : 1
}

sys.exit(run())
