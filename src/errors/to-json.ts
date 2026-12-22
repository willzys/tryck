import { isBigint, isObject } from '../utils/inspect'

const depthLimit = 32

// Error keeps message, name, cause and errors non-enumerable.
const errorFields = (error: Error) => ({
  ...error,
  message: error.message,
  name: error.name,
  ...('cause' in error && { cause: error.cause }),
  ...(error instanceof AggregateError && { errors: error.errors })
})

// JSON.stringify calls a toJSON itself, so an override that hides a field
// also applies when the error is a cause.
const writesItself = (value: object) =>
  'toJSON' in value &&
  typeof value.toJSON === 'function' &&
  value.toJSON !== serializable.toJSON

const writeFields = (fields: object, path: readonly object[]): object =>
  Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, jsonSafe(value, path)])
  )

const writeObject = (value: object, parents: readonly object[]) => {
  const path = [...parents, value]

  if (Array.isArray(value)) return value.map(item => jsonSafe(item, path))

  if (!(value instanceof Error)) return writeFields(value, path)

  return parents.length > depthLimit
    ? '[Truncated]'
    : writeFields(errorFields(value), path)
}

// JSON.stringify throws on a bigint and on a cycle.
const jsonSafe = (value: unknown, parents: readonly object[]): unknown => {
  if (isBigint(value)) return value.toString()

  if (!isObject(value)) return value

  if (parents.includes(value)) return '[Circular]'

  return writesItself(value) ? value : writeObject(value, parents)
}

export const serializable = {
  toJSON(this: Error): object {
    return writeFields(errorFields(this), [this])
  }
}
