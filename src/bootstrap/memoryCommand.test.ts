import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import command from '../commands/memory/index.js'
import { call as facadeCall } from '../commands/memory/memory.js'
import { MemoryFileSelector as CompatibilityMemoryFileSelector } from '../components/memory/MemoryFileSelector.js'
import { getRelativeMemoryPath } from '../components/memory/MemoryUpdateNotification.js'
import { getMemoryDisplayPath } from '../infrastructure/memory/memoryPath.js'
import { MemoryFileSelector } from '../presentation/memory/MemoryFileSelector.js'
import { call } from './memoryCommand.js'

describe('memory command composition', () => {
  test('preserves metadata, lazy runtime, and compatibility identities', async () => {
    expect(command).toMatchObject({
      type: 'local-jsx',
      name: 'memory',
      description: 'Edit Claude memory files',
    })
    expect(facadeCall).toBe(call)
    expect(CompatibilityMemoryFileSelector).toBe(MemoryFileSelector)
    expect(getRelativeMemoryPath).toBe(getMemoryDisplayPath)
    await expect(command.load()).resolves.toEqual({ call })
  })

  test('keeps file, editor, environment, cache, and path IO out of pure layers', () => {
    const sources = [
      ['domain', '../domain/memory/memoryDisplayPath.ts', 'ts'],
      ['option domain', '../domain/memory/memoryFileOptions.ts', 'ts'],
      ['folder domain', '../domain/memory/memoryFolderOptions.ts', 'ts'],
      ['selection history domain', '../domain/memory/memorySelectionHistory.ts', 'ts'],
      ['selection action application', '../application/memory/memorySelectionAction.ts', 'ts'],
      ['selector focus presentation', '../presentation/memory/memorySelectorFocus.ts', 'ts'],
      ['application', '../application/memory/editMemoryFile.ts', 'ts'],
      ['option application', '../application/memory/buildMemoryFileOptions.ts', 'ts'],
      ['folder application', '../application/memory/buildMemoryFolderOptions.ts', 'ts'],
      ['selection application', '../application/memory/memoryFileSelection.ts', 'ts'],
      ['selector application', '../application/memory/memoryFileSelector.ts', 'ts'],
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
      '../../utils/browser.js',
      '../../utils/settings/settings.js',
      '../../services/analytics/index.js',
      '../../services/autoDream/consolidationLock.js',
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

    const commandPresentationSource = readFileSync(
      new URL('../presentation/commands/memory.tsx', import.meta.url),
      'utf8',
    )
    const commandPresentationImportPaths = new Bun.Transpiler({
      loader: 'tsx',
    })
      .scanImports(commandPresentationSource)
      .map(imported => imported.path)
    expect(commandPresentationImportPaths).toContain(
      '../memory/MemoryFileSelector.js',
    )
    expect(commandPresentationImportPaths).not.toContain(
      '../../components/memory/MemoryFileSelector.js',
    )

    const selectorSource = readFileSync(
      new URL(
        '../presentation/memory/MemoryFileSelector.tsx',
        import.meta.url,
      ),
      'utf8',
    )
    const selectorImports = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(selectorSource)
    const selectorSideEffectImports = [
      'bun:bundle',
      'path',
      'fs/promises',
      '../../bootstrap/state.js',
      '../../utils/browser.js',
      '../../utils/claudemd.js',
      '../../utils/envUtils.js',
      '../../utils/file.js',
      '../../utils/memory/versions.js',
      '../../tools/AgentTool/agentMemory.js',
      '../../memdir/paths.js',
      '../../memdir/teamMemPaths.js',
      '../../utils/settings/settings.js',
      '../../services/analytics/index.js',
      '../../services/autoDream/config.js',
      '../../services/autoDream/consolidationLock.js',
    ]
    expect(
      selectorImports.filter(imported =>
        selectorSideEffectImports.includes(imported.path),
      ),
      'selector imports concrete side effects',
    ).toEqual([])
    expect(selectorSource).not.toContain('getAutoMemPath')
    expect(selectorSource).not.toContain('teamMemPaths')
    expect(selectorSource).not.toContain('getAgentMemoryDir')
    expect(selectorSource).toContain(
      'useState(memorySelector.isAutoMemoryEnabled)',
    )
    expect(selectorSource).toContain(
      'useState(memorySelector.isAutoDreamEnabled)',
    )
  })

  test('binds every restored memory dependency in Bootstrap', () => {
    const source = readFileSync(
      new URL('./memoryCommand.ts', import.meta.url),
      'utf8',
    )
    expect(source).toContain('createMemoryEditorUseCase')
    expect(source).toContain('createMemoryFileOptionsUseCase')
    expect(source).toContain('memoryFolderOptions')
    expect(source).toContain('createMemoryFileSelectionQuery')
    expect(source).toContain('createMemorySelectorUseCase')
    expect(source).toContain('clearMemoryFileCaches')
    expect(source).toContain('getMemoryFiles')
    expect(source).toContain('getClaudeConfigHomeDir')
    expect(source).toContain('getDisplayPath')
    expect(source).toContain('ensureMemoryDirectory')
    expect(source).toContain('ensureMemoryFile')
    expect(source).toContain('editMemoryFile')
    expect(source).toContain('getMemoryEditorEnvironment')
    expect(source).toContain('getMemoryDisplayPath')
    expect(source).toContain('logError')
    expect(source).toContain('ensureMemorySelectorFolder')
    expect(source).toContain('openMemorySelectorFolder')
    expect(source).toContain('setAutoMemoryEnabled')
    expect(source).toContain('trackAutoMemoryToggle')
    expect(source).toContain('setAutoDreamEnabled')
    expect(source).toContain('trackAutoDreamToggle')
    expect(source).toContain('isAutoMemoryEnabled')
    expect(source).toContain('isAutoDreamEnabled')
    expect(source).toContain('readLastConsolidatedAt')
    expect(source).toContain('getOriginalCwd')
    expect(source).toContain('projectIsInGitRepo')
    expect(source).toContain('createMemoryCommandCall')
  })
})
