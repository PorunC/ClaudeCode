import { describe, expect, test } from 'bun:test'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import {
  captureMcpStdioStderr,
  buildMcpStdioServerParameters,
  createMcpStdioTransport,
  terminateMcpStdioProcess,
  type McpStdioTransport,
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

  test('captures bounded stderr and detaches its listener', () => {
    let listener: ((data: Buffer) => void) | undefined
    const stderr = {
      on: (_event: string, handler: (data: Buffer) => void) => {
        listener = handler
      },
      off: (_event: string, handler: (data: Buffer) => void) => {
        if (listener === handler) listener = undefined
      },
    }
    const transport = {
      stderr,
      pid: null,
    } as unknown as McpStdioTransport
    const capture = captureMcpStdioStderr(transport, 5)

    listener?.(Buffer.from('12345'))
    listener?.(Buffer.from('ignored'))
    expect(capture.getOutput()).toBe('12345')
    capture.clear()
    expect(capture.getOutput()).toBe('')
    capture.detach()
    expect(listener).toBeUndefined()
  })

  test('escalates a live process through SIGINT, SIGTERM, and SIGKILL', async () => {
    const signals: Array<string | number> = []
    const logs: string[] = []
    const transport = { pid: 123 } as McpStdioTransport

    const result = await terminateMcpStdioProcess(transport, {
      log: message => logs.push(message),
      signalProcess: (_pid, signal) => signals.push(signal),
      isRunning: () => true,
      wait: async () => {},
    })

    expect(result).toBe(true)
    expect(signals).toEqual(['SIGINT', 'SIGTERM', 'SIGKILL'])
    expect(logs).toEqual([
      'Sending SIGINT to MCP server process',
      'SIGINT failed, sending SIGTERM to MCP server process',
      'SIGTERM failed, sending SIGKILL to MCP server process',
    ])
  })

  test('preserves the cleanup short-circuit when SIGINT cannot be sent', async () => {
    const logs: string[] = []
    const result = await terminateMcpStdioProcess(
      { pid: 123 } as McpStdioTransport,
      {
        log: message => logs.push(message),
        signalProcess: () => {
          throw new Error('permission denied')
        },
      },
    )

    expect(result).toBe(false)
    expect(logs).toEqual([
      'Sending SIGINT to MCP server process',
      'Error sending SIGINT: Error: permission denied',
    ])
  })

  test('keeps the MCP connection service free of SDK stdio construction', async () => {
    const source = await Bun.file(
      new URL('../../services/mcp/client.ts', import.meta.url),
    ).text()

    expect(source).toContain('createMcpStdioTransport')
    expect(source).toContain('captureMcpStdioStderr')
    expect(source).toContain('terminateMcpStdioProcess')
    expect(source).not.toContain("@modelcontextprotocol/sdk/client/stdio.js")
    expect(source).not.toContain("../../utils/subprocessEnv.js")
    expect(source).not.toContain('process.kill')
    expect(source).not.toContain('stderrHandler')
  })
})
