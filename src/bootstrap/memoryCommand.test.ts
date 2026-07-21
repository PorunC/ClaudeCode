import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import command from '../commands/memory/index.js'
import { call as facadeCall } from '../commands/memory/memory.js'
import { getRelativeMemoryPath } from '../components/memory/MemoryUpdateNotification.js'
import { getMemoryDisplayPath } from '../infrastructure/memory/memoryPath.js'
import { call } from './memoryCommand.js'

describe('memory command composition', () => {
  test('preserves metadata, lazy runtime, and compatibility identities', async () => {
    expect(command).toMatchObject({
      type: 'local-jsx',
      name: 'memory',
      description: 'Edit Claude memory files',
    })
    expect(facadeCall).toBe(call)
    expect(getRelativeMemoryPath).toBe(getMemoryDisplayPath)
    await expect(command.load()).resolves.toEqual({ call })
  })

  test('keeps file, editor, environment, cache, and path IO out of pure layers', () => {
    const sources = [
      ['domain', '../domain/memory/memoryDisplayPath.ts', 'ts'],
      ['application', '../application/memory/editMemoryFile.ts', 'ts'],
      ['presentation', '../presentation/commands/memory.tsx', 'tsx'],
    ] as const
    const forbiddenImports = [
      'fs',
      'fs/promises',
      'os',
      'path',
      '../../utils/claudemd.js',
      '../../utils/envUtils.js',
      '../../utils/log.js',
      '../../utils/promptEditor.js',
      '../../infrastructure/memory/memoryFileEditor.js',
      '../../infrastructure/memory/memoryPath.js',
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
        `${name} imports concrete runtime IO`,
      ).toEqual([])
      expect(source, `${name} reads environment state`).not.toContain(
        'process.env',
      )
    }
  })

  test('binds every restored editing dependency in Bootstrap', () => {
    const source = readFileSync(
      new URL('./memoryCommand.ts', import.meta.url),
      'utf8',
    )
    expect(source).toContain('createMemoryEditorUseCase')
    expect(source).toContain('clearMemoryFileCaches')
    expect(source).toContain('getMemoryFiles')
    expect(source).toContain('getClaudeConfigHomeDir')
    expect(source).toContain('ensureMemoryDirectory')
    expect(source).toContain('ensureMemoryFile')
    expect(source).toContain('editMemoryFile')
    expect(source).toContain('getMemoryEditorEnvironment')
    expect(source).toContain('getMemoryDisplayPath')
    expect(source).toContain('logError')
    expect(source).toContain('createMemoryCommandCall')
  })
})
