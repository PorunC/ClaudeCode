import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import pluginCommand from './index.js'

describe('plugin command composition', () => {
  test('requires the command registry loader to be composed', async () => {
    await expect(pluginCommand.load()).rejects.toThrow(
      'Plugin command runtime was not configured',
    )
  })

  test('lets main own the production implementation edge', () => {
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

    const mainSource = readFileSync(
      new URL('../../main.tsx', import.meta.url),
      'utf8',
    )
    expect(mainSource).toContain(
      "configurePluginCommandLoader(() => import('./commands/plugin/plugin.js'))",
    )
  })
})
