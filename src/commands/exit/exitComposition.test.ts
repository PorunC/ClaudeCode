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

  test('keeps exit completion orchestration out of the worktree UI', () => {
    const exitSource = readFileSync(
      new URL('./exit.tsx', import.meta.url),
      'utf8',
    )
    expect(exitSource).toContain(
      "from '../../application/session/exitSession.js'",
    )

    const flowSource = readFileSync(
      new URL('../../components/ExitFlow.tsx', import.meta.url),
      'utf8',
    )
    const flowImports = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(flowSource)
      .map(imported => imported.path)

    expect(flowImports).not.toContain('lodash-es/sample.js')
    expect(flowImports).not.toContain('../utils/gracefulShutdown.js')
  })
})
