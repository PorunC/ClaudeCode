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
})
