import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import exitCommand from './index.js'

describe('exit command composition', () => {
  test('preserves CLI metadata and requires the loader to be composed', async () => {
    expect(exitCommand).toMatchObject({
      type: 'local-jsx',
      name: 'exit',
      aliases: ['quit'],
      immediate: true,
    })
    await expect(exitCommand.load()).rejects.toThrow(
      'Exit command runtime was not configured',
    )
  })

  test('lets Bootstrap own the lazy implementation edge', () => {
    const indexSource = readFileSync(
      new URL('./index.ts', import.meta.url),
      'utf8',
    )
    const indexImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      indexSource,
    )

    expect(
      indexImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === './exit.js',
      ),
    ).toBe(false)

    const bootstrapSource = readFileSync(
      new URL('../../bootstrap/commandLoaders.ts', import.meta.url),
      'utf8',
    )
    expect(bootstrapSource).toContain(
      "configureExitCommandLoader(() => import('./sessionExit.js'))",
    )
  })

  test('delegates composition to Bootstrap and rendering to Presentation', () => {
    const exitSource = readFileSync(
      new URL('./exit.tsx', import.meta.url),
      'utf8',
    )
    const exitImports = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(exitSource)
      .map(imported => imported.path)
    expect(exitImports).toEqual(['../../bootstrap/sessionExit.js'])

    const bootstrapSource = readFileSync(
      new URL('../../bootstrap/sessionExit.ts', import.meta.url),
      'utf8',
    )
    const bootstrapImports = new Bun.Transpiler({ loader: 'ts' })
      .scanImports(bootstrapSource)
      .map(imported => imported.path)
    expect(bootstrapImports).toContain(
      '../application/session/exitSession.js',
    )
    expect(bootstrapImports).toContain(
      '../infrastructure/session/tmuxClient.js',
    )
    expect(bootstrapImports).toContain('./worktreeExit.js')
    expect(bootstrapImports).toContain(
      '../presentation/commands/exit.js',
    )
    expect(bootstrapSource).toContain("feature('BG_SESSIONS')")

    const presentationSource = readFileSync(
      new URL('../../presentation/commands/exit.tsx', import.meta.url),
      'utf8',
    )
    const presentationImports = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(presentationSource)
      .map(imported => imported.path)
    expect(presentationImports).toContain('lodash-es/sample.js')
    expect(presentationImports).not.toContain(
      '../../infrastructure/session/tmuxClient.js',
    )

    const flowSource = readFileSync(
      new URL('../../presentation/commands/ExitFlow.tsx', import.meta.url),
      'utf8',
    )
    const flowImports = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(flowSource)
      .map(imported => imported.path)

    expect(flowImports).not.toContain('lodash-es/sample.js')
    expect(flowImports).not.toContain('../../utils/gracefulShutdown.js')
    expect(flowImports).toContain('../worktree/WorktreeExitDialog.js')
    expect(flowImports).not.toContain(
      '../../components/WorktreeExitDialog.js',
    )

    const dialogSource = readFileSync(
      new URL(
        '../../presentation/worktree/WorktreeExitDialog.tsx',
        import.meta.url,
      ),
      'utf8',
    )
    const dialogImports = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(dialogSource)
      .map(imported => imported.path)
    expect(dialogSource).toContain(
      '../../application/worktree/exitWorktree.js',
    )
    expect(dialogImports).not.toContain('../../utils/execFileNoThrow.js')
    expect(dialogImports).not.toContain('../../utils/worktree.js')
    expect(dialogImports).not.toContain('../../utils/sessionStorage.js')
    expect(dialogImports).not.toContain('src/services/analytics/index.js')

    const dialogCompatibilitySource = readFileSync(
      new URL('../../components/WorktreeExitDialog.tsx', import.meta.url),
      'utf8',
    )
    const dialogCompatibilityImports = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(dialogCompatibilitySource)
      .map(imported => imported.path)
    expect(dialogCompatibilityImports).toEqual([
      '../presentation/worktree/WorktreeExitDialog.js',
    ])

    const compatibilitySource = readFileSync(
      new URL('../../components/ExitFlow.tsx', import.meta.url),
      'utf8',
    )
    const compatibilityImports = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(compatibilitySource)
      .map(imported => imported.path)
    expect(compatibilityImports).toContain(
      '../presentation/commands/ExitFlow.js',
    )
  })

  test('routes REPL exits through the composed command', () => {
    const replSource = readFileSync(
      new URL('../../screens/REPL.tsx', import.meta.url),
      'utf8',
    )

    expect(replSource).not.toContain("from '../components/ExitFlow.js'")
    expect(replSource).not.toContain("spawnSync('tmux', ['detach-client']")
    expect(replSource).not.toContain("feature('BG_SESSIONS') && isBgSession()")
    expect(replSource).toContain('exitMod.call(onExitDone)')
  })
})
