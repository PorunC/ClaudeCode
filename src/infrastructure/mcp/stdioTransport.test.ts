import { describe, expect, test } from 'bun:test'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import {
  buildMcpStdioServerParameters,
  createMcpStdioTransport,
} from './stdioTransport.js'

describe('MCP stdio transport adapter', () => {
  test('preserves shell-prefix, argument, environment, and stderr semantics', () => {
    expect(
      buildMcpStdioServerParameters({
        command: 'node',
        args: ['server.js', '--stdio'],
        env: { MCP_TOKEN: 'server-token' },
        shellPrefix: 'bash',
        inheritedEnv: { PATH: '/usr/bin', MCP_TOKEN: 'inherited-token' },
      }),
    ).toEqual({
      command: 'bash',
      args: ['node server.js --stdio'],
      env: {
        PATH: '/usr/bin',
        MCP_TOKEN: 'server-token',
      },
      stderr: 'pipe',
    })
  })

  test('reads the shell-prefix environment at transport composition time', () => {
    const previous = process.env.CLAUDE_CODE_SHELL_PREFIX
    try {
      process.env.CLAUDE_CODE_SHELL_PREFIX = 'runtime-shell'
      expect(
        buildMcpStdioServerParameters({
          command: 'node',
          args: ['server.js'],
          inheritedEnv: {},
        }),
      ).toMatchObject({
        command: 'runtime-shell',
        args: ['node server.js'],
      })

      process.env.CLAUDE_CODE_SHELL_PREFIX = ''
      expect(
        buildMcpStdioServerParameters({
          command: 'node',
          args: ['server.js'],
          inheritedEnv: {},
        }),
      ).toMatchObject({
        command: 'node',
        args: ['server.js'],
      })
    } finally {
      if (previous === undefined) delete process.env.CLAUDE_CODE_SHELL_PREFIX
      else process.env.CLAUDE_CODE_SHELL_PREFIX = previous
    }
  })

  test('creates a process transport without starting it', () => {
    const transport = createMcpStdioTransport({
      command: 'node',
      args: ['server.js'],
      inheritedEnv: {},
      shellPrefix: '',
    })

    expect(transport).toBeInstanceOf(StdioClientTransport)
    expect(transport.pid).toBeNull()
    expect(transport.stderr).not.toBeNull()
  })

  test('keeps the MCP connection service free of SDK stdio construction', async () => {
    const source = await Bun.file(
      new URL('../../services/mcp/client.ts', import.meta.url),
    ).text()

    expect(source).toContain('createMcpStdioTransport')
    expect(source).not.toContain("@modelcontextprotocol/sdk/client/stdio.js")
    expect(source).not.toContain("../../utils/subprocessEnv.js")
  })
})
