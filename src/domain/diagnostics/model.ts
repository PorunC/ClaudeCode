export type DiagnosticSeverity = 'Error' | 'Warning' | 'Info' | 'Hint'

export type Diagnostic = {
  message: string
  severity: DiagnosticSeverity
  range: {
    start: { line: number; character: number }
    end: { line: number; character: number }
  }
  source?: string
  code?: string
}

export type DiagnosticFile = {
  uri: string
  diagnostics: Diagnostic[]
}

const DIAGNOSTIC_URI_PREFIXES = [
  'file://',
  '_claude_fs_right:',
  '_claude_fs_left:',
] as const

/** Remove editor transport prefixes before platform path normalization. */
export function stripDiagnosticUriPrefix(uri: string): string {
  for (const prefix of DIAGNOSTIC_URI_PREFIXES) {
    if (uri.startsWith(prefix)) return uri.slice(prefix.length)
  }
  return uri
}

export function areDiagnosticsEqual(
  first: Diagnostic,
  second: Diagnostic,
): boolean {
  return (
    first.message === second.message &&
    first.severity === second.severity &&
    first.source === second.source &&
    first.code === second.code &&
    first.range.start.line === second.range.start.line &&
    first.range.start.character === second.range.start.character &&
    first.range.end.line === second.range.end.line &&
    first.range.end.character === second.range.end.character
  )
}

/** Compare diagnostic sets without depending on server response order. */
export function areDiagnosticArraysEqual(
  first: Diagnostic[],
  second: Diagnostic[],
): boolean {
  if (first.length !== second.length) return false
  return (
    first.every(item =>
      second.some(candidate => areDiagnosticsEqual(item, candidate)),
    ) &&
    second.every(item =>
      first.some(candidate => areDiagnosticsEqual(item, candidate)),
    )
  )
}
