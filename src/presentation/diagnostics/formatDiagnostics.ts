import figures from 'figures'
import type {
  DiagnosticFile,
  DiagnosticSeverity,
} from '../../domain/diagnostics/model.js'

const MAX_DIAGNOSTICS_SUMMARY_CHARS = 4000
const TRUNCATION_MARKER = '…[truncated]'

export function getDiagnosticSeveritySymbol(
  severity: DiagnosticSeverity,
): string {
  return (
    {
      Error: figures.cross,
      Warning: figures.warning,
      Info: figures.info,
      Hint: figures.star,
    }[severity] || figures.bullet
  )
}

/** Format diagnostics for model context while enforcing its legacy size cap. */
export function formatDiagnosticsSummary(files: DiagnosticFile[]): string {
  const result = files
    .map(file => {
      const filename = file.uri.split('/').pop() || file.uri
      const diagnostics = file.diagnostics
        .map(diagnostic => {
          const severitySymbol = getDiagnosticSeveritySymbol(
            diagnostic.severity,
          )
          return `  ${severitySymbol} [Line ${diagnostic.range.start.line + 1}:${diagnostic.range.start.character + 1}] ${diagnostic.message}${diagnostic.code ? ` [${diagnostic.code}]` : ''}${diagnostic.source ? ` (${diagnostic.source})` : ''}`
        })
        .join('\n')

      return `${filename}:\n${diagnostics}`
    })
    .join('\n\n')

  return result.length > MAX_DIAGNOSTICS_SUMMARY_CHARS
    ? result.slice(0, MAX_DIAGNOSTICS_SUMMARY_CHARS - TRUNCATION_MARKER.length) +
        TRUNCATION_MARKER
    : result
}
