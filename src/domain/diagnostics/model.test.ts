import { describe, expect, test } from 'bun:test'
import {
  areDiagnosticArraysEqual,
  areDiagnosticsEqual,
  stripDiagnosticUriPrefix,
  type Diagnostic,
} from './model.js'

function diagnostic(overrides: Partial<Diagnostic> = {}): Diagnostic {
  return {
    message: 'Unexpected token',
    severity: 'Error',
    range: {
      start: { line: 1, character: 2 },
      end: { line: 1, character: 3 },
    },
    source: 'typescript',
    code: 'TS1005',
    ...overrides,
  }
}

describe('diagnostic domain model', () => {
  test('strips only established editor URI prefixes', () => {
    expect(stripDiagnosticUriPrefix('file:///workspace/file.ts')).toBe(
      '/workspace/file.ts',
    )
    expect(stripDiagnosticUriPrefix('_claude_fs_right:/workspace/file.ts')).toBe(
      '/workspace/file.ts',
    )
    expect(stripDiagnosticUriPrefix('_claude_fs_left:/workspace/file.ts')).toBe(
      '/workspace/file.ts',
    )
    expect(stripDiagnosticUriPrefix('https://example.com/file.ts')).toBe(
      'https://example.com/file.ts',
    )
  })

  test('compares every diagnostic identity field', () => {
    const original = diagnostic()

    expect(areDiagnosticsEqual(original, diagnostic())).toBe(true)
    expect(
      areDiagnosticsEqual(original, diagnostic({ message: 'Different' })),
    ).toBe(false)
    expect(
      areDiagnosticsEqual(
        original,
        diagnostic({
          range: {
            start: { line: 1, character: 2 },
            end: { line: 2, character: 3 },
          },
        }),
      ),
    ).toBe(false)
  })

  test('compares arrays as order-independent diagnostic sets', () => {
    const error = diagnostic()
    const warning = diagnostic({
      message: 'Unused value',
      severity: 'Warning',
      code: 'TS6133',
    })

    expect(areDiagnosticArraysEqual([error, warning], [warning, error])).toBe(
      true,
    )
    expect(areDiagnosticArraysEqual([error], [warning])).toBe(false)
    expect(areDiagnosticArraysEqual([error], [error, warning])).toBe(false)
  })
})
