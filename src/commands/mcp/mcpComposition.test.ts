import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import mcpCommand from './index.js'

describe('MCP command composition', () => {
  test('requires the command registry loader to be composed', async () => {
    await expect(mcpCommand.load()).rejects.toThrow(
      'MCP command runtime was not configured',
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
          imported.kind === 'dynamic-import' && imported.path === './mcp.js',
      ),
    ).toBe(false)

    const bootstrapSource = readFileSync(
      new URL('../../bootstrap/commandLoaders.ts', import.meta.url),
      'utf8',
    )
    expect(bootstrapSource).toContain(
      "configureMcpCommandLoader(() => import('../commands/mcp/mcp.js'))",
    )
  })
})
