import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import exportCommand from './index.js'

describe('export command composition', () => {
  test('preserves CLI metadata and requires the loader to be composed', async () => {
    expect(exportCommand).toMatchObject({
      type: 'local-jsx',
      name: 'export',
      argumentHint: '[filename]',
    })
    await expect(exportCommand.load()).rejects.toThrow(
      'Export command runtime was not configured',
    )
  })

  test('lets Bootstrap own the production implementation edge', () => {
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
          imported.path === './export.js',
      ),
    ).toBe(false)

    const bootstrapSource = readFileSync(
      new URL('../../bootstrap/commandLoaders.ts', import.meta.url),
      'utf8',
    )
    expect(bootstrapSource).toContain(
      "configureExportCommandLoader(() => import('../commands/export/export.js'))",
    )
  })
})
