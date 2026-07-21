import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { extraUsage } from './index.js'

describe('extra usage command composition', () => {
  test('requires the interactive command loader to be composed', async () => {
    await expect(extraUsage.load()).rejects.toThrow(
      'Extra usage command runtime was not configured',
    )
  })

  test('lets Bootstrap compose the use case and login presentation', () => {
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
    ).toBe(false)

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
    ).toBe(false)
    expect(commandSource).not.toContain('runExtraUsage,')
    expect(commandSource).toContain(
      "throw new Error('Extra usage command runtime was not configured')",
    )

    const bootstrapSource = readFileSync(
      new URL('../../bootstrap/commandLoaders.ts', import.meta.url),
      'utf8',
    )
    expect(bootstrapSource).toContain('configureExtraUsageCommandLoader(async () =>')
    expect(bootstrapSource).toContain(
      'call: command.createExtraUsageCommandCall({',
    )
    expect(bootstrapSource).toContain(
      'renderLogin: props => React.createElement(login.Login, props)',
    )
  })
})
