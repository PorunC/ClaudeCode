import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import permissionsCommand from './index.js'

describe('permissions command composition', () => {
  test('preserves the restored lazy loader compatibility path', async () => {
    await expect(permissionsCommand.load()).resolves.toMatchObject({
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
          imported.path === './permissions.js',
      ),
    ).toBe(true)

    const mainSource = readFileSync(
      new URL('../../main.tsx', import.meta.url),
      'utf8',
    )
    expect(mainSource).toContain(
      "configurePermissionsCommandLoader(() => import('./commands/permissions/permissions.js'))",
    )
  })
})
