import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import * as exportFacade from '../commands/export/export.js'
import {
  extractFirstPrompt,
  sanitizeExportFilename,
} from '../domain/export/exportFilename.js'
import { call } from './exportCommand.js'

describe('export command composition', () => {
  test('preserves the runtime and helper facade identities', () => {
    expect(exportFacade.call).toBe(call)
    expect(exportFacade.extractFirstPrompt).toBe(extractFirstPrompt)
    expect(exportFacade.sanitizeFilename).toBe(sanitizeExportFilename)
  })

  test('keeps IO out of Application and Presentation', () => {
    const sources = [
      ['application', '../application/export/exportConversation.ts', 'ts'],
      ['presentation', '../presentation/commands/export.tsx', 'tsx'],
      ['dialog', '../components/ExportDialog.tsx', 'tsx'],
    ] as const
    const forbiddenImports = [
      'fs',
      'fs/promises',
      'path',
      '../../utils/cwd.js',
      '../../utils/slowOperations.js',
      '../utils/cwd.js',
      '../utils/slowOperations.js',
      '../ink/termio/osc.js',
      '../../infrastructure/copy/copyOutput.js',
      '../../infrastructure/export/exportFile.js',
    ]

    for (const [name, relativePath, loader] of sources) {
      const source = readFileSync(
        new URL(relativePath, import.meta.url),
        'utf8',
      )
      const imports = new Bun.Transpiler({ loader }).scanImports(source)
      expect(
        imports.filter(imported =>
          forbiddenImports.includes(imported.path),
        ),
        `${name} imports IO`,
      ).toEqual([])
      expect(source, `${name} writes stdout`).not.toContain(
        'process.stdout',
      )
    }
  })

  test('binds renderer, clock, domain policy, and Infrastructure adapters', () => {
    const bootstrap = readFileSync(
      new URL('./exportCommand.ts', import.meta.url),
      'utf8',
    )
    expect(bootstrap).toContain('createExportConversationUseCase')
    expect(bootstrap).toContain('renderMessagesToPlainText')
    expect(bootstrap).toContain('extractFirstPrompt')
    expect(bootstrap).toContain('now: () => new Date()')
    expect(bootstrap).toContain('resolveExportFilePath')
    expect(bootstrap).toContain('writeExportFile')
    expect(bootstrap).toContain('copyTextToTerminalClipboard')
    expect(bootstrap).toContain('createExportCommandCall')
  })
})
