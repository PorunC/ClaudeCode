import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import pluginCommand from './index.js'

describe('plugin command composition', () => {
  test('requires the command registry loader to be composed', async () => {
    await expect(pluginCommand.load()).rejects.toThrow(
      'Plugin command runtime was not configured',
    )
  })

  test('lets Bootstrap own the production implementation edge', () => {
    const indexSource = readFileSync(
      new URL('./index.tsx', import.meta.url),
      'utf8',
    )
    const indexImports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(
      indexSource,
    )

    expect(
      indexImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === './plugin.js',
      ),
    ).toBe(false)

    const bootstrapSource = readFileSync(
      new URL('../../bootstrap/commandLoaders.ts', import.meta.url),
      'utf8',
    )
    expect(bootstrapSource).toContain(
      "configurePluginCommandLoader(() => import('../commands/plugin/plugin.js'))",
    )
  })
})
