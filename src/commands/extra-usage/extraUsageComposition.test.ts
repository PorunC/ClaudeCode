import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { extraUsage } from './index.js'

describe('extra usage command composition', () => {
  test('preserves the restored interactive command loader', async () => {
    await expect(extraUsage.load()).resolves.toMatchObject({
      call: expect.any(Function),
    })
  })

  test('lets main compose the use case and login presentation', () => {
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
          imported.path === './extra-usage.js',
      ),
    ).toBe(true)

    const commandSource = readFileSync(
      new URL('./extra-usage.tsx', import.meta.url),
      'utf8',
    )
    const commandImports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(
      commandSource,
    )
    expect(
      commandImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../login/login.js',
      ),
    ).toBe(true)

    const mainSource = readFileSync(
      new URL('../../main.tsx', import.meta.url),
      'utf8',
    )
    expect(mainSource).toContain('configureExtraUsageCommandLoader(async () =>')
    expect(mainSource).toContain(
      'call: command.createExtraUsageCommandCall({',
    )
    expect(mainSource).toContain(
      'renderLogin: props => React.createElement(login.Login, props)',
    )
  })
})
