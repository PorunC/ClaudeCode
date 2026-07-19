import { describe, expect, test } from 'bun:test'
import figures from 'figures'
import type { DiagnosticFile } from '../../domain/diagnostics/model.js'
import {
  formatDiagnosticsSummary,
  getDiagnosticSeveritySymbol,
} from './formatDiagnostics.js'

const files: DiagnosticFile[] = [
  {
    uri: 'file:///workspace/example.ts',
    diagnostics: [
      {
        message: 'Unexpected token',
        severity: 'Error',
        range: {
          start: { line: 1, character: 2 },
          end: { line: 1, character: 3 },
        },
        code: 'TS1005',
        source: 'typescript',
      },
    ],
  },
]

describe('diagnostic presentation formatting', () => {
  test('maps every severity to the established terminal symbol', () => {
    expect(getDiagnosticSeveritySymbol('Error')).toBe(figures.cross)
    expect(getDiagnosticSeveritySymbol('Warning')).toBe(figures.warning)
    expect(getDiagnosticSeveritySymbol('Info')).toBe(figures.info)
    expect(getDiagnosticSeveritySymbol('Hint')).toBe(figures.star)
  })

  test('formats filenames, one-based positions, codes, and sources', () => {
    expect(formatDiagnosticsSummary(files)).toBe(
      `example.ts:\n  ${figures.cross} [Line 2:3] Unexpected token [TS1005] (typescript)`,
    )
  })

  test('preserves the 4000-character summary cap and marker', () => {
    const summary = formatDiagnosticsSummary([
      {
        uri: 'large.ts',
        diagnostics: [
          {
            message: 'x'.repeat(5000),
            severity: 'Warning',
            range: {
              start: { line: 0, character: 0 },
              end: { line: 0, character: 1 },
            },
          },
        ],
      },
    ])

    expect(summary).toHaveLength(4000)
    expect(summary.endsWith('…[truncated]')).toBe(true)
  })

  test('preserves legacy static formatting behavior', async () => {
    const legacy = await import('../../services/diagnosticTracking.js')

    expect(legacy.DiagnosticTrackingService.formatDiagnosticsSummary(files)).toBe(
      formatDiagnosticsSummary(files),
    )
    expect(legacy.DiagnosticTrackingService.getSeveritySymbol('Error')).toBe(
      getDiagnosticSeveritySymbol('Error'),
    )
  })
})
