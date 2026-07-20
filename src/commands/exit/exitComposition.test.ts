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

  test('lets main own the production implementation edge', () => {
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

    const mainSource = readFileSync(
      new URL('../../main.tsx', import.meta.url),
      'utf8',
    )
    expect(mainSource).toContain(
      "configureExitCommandLoader(() => import('./commands/exit/exit.js'))",
    )
  })

  test('delegates exit rendering to the Presentation owner', () => {
    const exitSource = readFileSync(
      new URL('./exit.tsx', import.meta.url),
      'utf8',
    )
    expect(exitSource).toContain(
      "from '../../application/session/exitSession.js'",
    )
    expect(exitSource).toContain(
      "from '../../presentation/commands/exit.js'",
    )
    expect(exitSource).not.toContain("from '../../components/ExitFlow.js'")
    const exitImports = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(exitSource)
      .map(imported => imported.path)
    expect(exitImports).toContain(
      '../../infrastructure/session/tmuxClient.js',
    )
    expect(exitImports).not.toContain('child_process')

    const flowSource = readFileSync(
      new URL('../../presentation/commands/ExitFlow.tsx', import.meta.url),
      'utf8',
    )
    const flowImports = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(flowSource)
      .map(imported => imported.path)

    expect(flowImports).not.toContain('lodash-es/sample.js')
    expect(flowImports).not.toContain('../../utils/gracefulShutdown.js')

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
