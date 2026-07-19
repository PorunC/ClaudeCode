import { describe, expect, test } from 'bun:test'
import type { DiagnosticFile } from '../../domain/diagnostics/model.js'
import {
  getDiagnosticAttachments,
  getLSPDiagnosticAttachments,
  type DiagnosticAttachmentDependencies,
} from './diagnosticAttachments.js'

type Context = { hasBash: boolean }

const diagnostics: DiagnosticFile[] = [
  { uri: 'file:///src/app.ts', diagnostics: [] },
]

function dependencies(
  overrides: Partial<DiagnosticAttachmentDependencies<Context>> = {},
): DiagnosticAttachmentDependencies<Context> {
  return {
    hasBashTool: context => context.hasBash,
    getNewDiagnostics: async () => [],
    checkForLSPDiagnostics: () => [],
    clearAllLSPDiagnostics: () => {},
    logDebug: () => {},
    toError: error => (error instanceof Error ? error : new Error(String(error))),
    reportError: () => {},
    ...overrides,
  }
}

describe('diagnostic attachment application flow', () => {
  test('skips both sources when Bash is unavailable', async () => {
    let reads = 0
    const deps = dependencies({
      getNewDiagnostics: async () => {
        reads++
        return diagnostics
      },
      checkForLSPDiagnostics: () => {
        reads++
        return [{ files: diagnostics }]
      },
    })

    expect(await getDiagnosticAttachments({ hasBash: false }, deps)).toEqual([])
    expect(await getLSPDiagnosticAttachments({ hasBash: false }, deps)).toEqual(
      [],
    )
    expect(reads).toBe(0)
  })

  test('projects new IDE diagnostics as one attachment', async () => {
    const result = await getDiagnosticAttachments(
      { hasBash: true },
      dependencies({ getNewDiagnostics: async () => diagnostics }),
    )

    expect(result).toEqual([
      { type: 'diagnostics', files: diagnostics, isNew: true },
    ])
  })

  test('drains and clears pending LSP diagnostic sets', async () => {
    let cleared = 0
    const result = await getLSPDiagnosticAttachments(
      { hasBash: true },
      dependencies({
        checkForLSPDiagnostics: () => [
          { files: diagnostics },
          { files: [{ uri: 'file:///src/index.ts', diagnostics: [] }] },
        ],
        clearAllLSPDiagnostics: () => {
          cleared++
        },
      }),
    )

    expect(result).toHaveLength(2)
    expect(result[0]).toEqual({
      type: 'diagnostics',
      files: diagnostics,
      isNew: true,
    })
    expect(cleared).toBe(1)
  })

  test('reports LSP failures and returns no attachments', async () => {
    const reported: Error[] = []
    const result = await getLSPDiagnosticAttachments(
      { hasBash: true },
      dependencies({
        checkForLSPDiagnostics: () => {
          throw new Error('registry unavailable')
        },
        reportError: error => reported.push(error),
      }),
    )

    expect(result).toEqual([])
    expect(reported[0]?.message).toBe(
      'Failed to get LSP diagnostic attachments: registry unavailable',
    )
  })
})
