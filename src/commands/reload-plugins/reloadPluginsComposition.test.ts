import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import reloadPluginsCommand from './index.js'

describe('reload plugins command composition', () => {
  test('preserves the restored lazy loader compatibility path', async () => {
    await expect(reloadPluginsCommand.load()).resolves.toMatchObject({
      call: expect.any(Function),
    })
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
          imported.path === './reload-plugins.js',
      ),
    ).toBe(true)

    const mainSource = readFileSync(
      new URL('../../main.tsx', import.meta.url),
      'utf8',
    )
    expect(mainSource).toContain(
      "configureReloadPluginsCommandLoader(() => import('./commands/reload-plugins/reload-plugins.js'))",
    )
  })
})
