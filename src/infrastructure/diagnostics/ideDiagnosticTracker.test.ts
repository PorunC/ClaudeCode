import { describe, expect, test } from 'bun:test'
import {
  diagnosticTracker,
  DiagnosticTrackingService,
  normalizeDiagnosticFileUri,
  parseDiagnosticResult,
} from './ideDiagnosticTracker.js'

describe('IDE diagnostic tracking infrastructure', () => {
  test('parses the first MCP text block and ignores unsupported results', () => {
    const files = [
      {
        uri: 'file:///workspace/file.ts',
        diagnostics: [],
      },
    ]

    expect(
      parseDiagnosticResult([
        { type: 'image', data: 'ignored' },
        { type: 'text', text: JSON.stringify(files) },
      ]),
    ).toEqual(files)
    expect(parseDiagnosticResult({ type: 'text', text: '[]' })).toEqual([])
    expect(parseDiagnosticResult([{ type: 'image' }])).toEqual([])
  })

  test('normalizes every established diagnostic transport prefix', () => {
    const expected = normalizeDiagnosticFileUri('/workspace/file.ts')

    expect(normalizeDiagnosticFileUri('file:///workspace/file.ts')).toBe(
      expected,
    )
    expect(
      normalizeDiagnosticFileUri('_claude_fs_right:/workspace/file.ts'),
    ).toBe(expected)
    expect(
      normalizeDiagnosticFileUri('_claude_fs_left:/workspace/file.ts'),
    ).toBe(expected)
  })

  test('preserves singleton class identity and disconnected behavior', async () => {
    const standalone = new DiagnosticTrackingService()

    expect(DiagnosticTrackingService.getInstance()).toBe(diagnosticTracker)
    expect(diagnosticTracker).toBeInstanceOf(DiagnosticTrackingService)
    expect(await standalone.getNewDiagnostics()).toEqual([])
    expect(await standalone.ensureFileOpened('/workspace/file.ts')).toBeUndefined()
  })
})
