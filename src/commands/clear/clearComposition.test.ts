import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import clearCommand from './index.js'

describe('clear command composition', () => {
  test('requires the command registry loader to be composed', async () => {
    await expect(clearCommand.load()).rejects.toThrow(
      'Clear command runtime was not configured',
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
          imported.path === './clear.js',
      ),
    ).toBe(false)

    const bootstrapSource = readFileSync(
      new URL('../../bootstrap/commandLoaders.ts', import.meta.url),
      'utf8',
    )
    expect(bootstrapSource).toContain(
      "configureClearCommandLoader(() => import('../commands/clear/clear.js'))",
    )
  })
})
