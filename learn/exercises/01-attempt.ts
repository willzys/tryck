// 1. Replace a try/catch
//
// The catch below hides every error, a typo in your own code included.
// Use attempt to catch only SyntaxError, and match to pick the answer.
// The bug in `load` must then throw instead of returning the defaults.
//
// Docs: docs/api.md, attempt and match

export const defaults = { port: 3000 }

export const readConfig = (load: () => string): { port: number } => {
  try {
    return JSON.parse(load())
  } catch {
    return defaults
  }
}
