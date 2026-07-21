import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import reloadPluginsCommand from './index.js'

describe('reload plugins command composition', () => {
  test('requires the command registry loader to be composed', async () => {
    await expect(reloadPluginsCommand.load()).rejects.toThrow(
      'Reload plugins command runtime was not configured',
    )
  })

  test('lets Bootstrap own the lazy compatibility entrypoint', () => {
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
          imported.path === './reload-plugins.js',
      ),
    ).toBe(false)

    const bootstrapSource = readFileSync(
      new URL('../../bootstrap/commandLoaders.ts', import.meta.url),
      'utf8',
    )
    expect(bootstrapSource).toContain(
      "configureReloadPluginsCommandLoader(() => import('../commands/reload-plugins/reload-plugins.js'))",
    )
  })
})
