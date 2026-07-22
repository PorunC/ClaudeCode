import { describe, expect, test } from 'bun:test'
import {
  prepareMcpConnectionMetadata,
  type McpConnectionMetadataClient,
} from './connectionMetadata.js'

type Capabilities = {
  tools?: boolean
}

type ServerVersion = {
  version: string
}

function createClient(
  trace: string[],
  values: {
    capabilities?: Capabilities
    serverVersion?: ServerVersion
    instructions?: string
  },
): McpConnectionMetadataClient<Capabilities, ServerVersion> {
  return {
    getServerCapabilities: () => {
      trace.push('capabilities')
      return values.capabilities
    },
    getServerVersion: () => {
      trace.push('version')
      return values.serverVersion
    },
    getInstructions: () => {
      trace.push('instructions')
      return values.instructions
    },
  }
}

describe('MCP connection metadata application flow', () => {
  test('reads metadata in order and logs the formatted capability summary', () => {
    const trace: string[] = []

    const result = prepareMcpConnectionMetadata({
      client: createClient(trace, {
        capabilities: { tools: true },
        serverVersion: { version: '1.2.3' },
        instructions: 'short instructions',
      }),
      maxInstructionLength: 100,
      formatCapabilities: (capabilities, version) => {
        trace.push('format')
        return JSON.stringify({ capabilities, version })
      },
      logDebug: message => trace.push(`log:${message}`),
    })

    expect(result).toEqual({
      capabilities: { tools: true },
      serverVersion: { version: '1.2.3' },
      instructions: 'short instructions',
    })
    expect(trace).toEqual([
      'capabilities',
      'version',
      'instructions',
      'format',
      'log:Connection established with capabilities: {"capabilities":{"tools":true},"version":{"version":"1.2.3"}}',
    ])
  })

  test('truncates long instructions and logs the original and capped lengths', () => {
    const trace: string[] = []
    const instructions = '1234567890'

    const result = prepareMcpConnectionMetadata({
      client: createClient(trace, { instructions }),
      maxInstructionLength: 5,
      formatCapabilities: () => '{}',
      logDebug: message => trace.push(message),
    })

    expect(result.instructions).toBe('12345… [truncated]')
    expect(trace).toEqual([
      'capabilities',
      'version',
      'instructions',
      'Server instructions truncated from 10 to 5 chars',
      'Connection established with capabilities: {}',
    ])
  })

  test('preserves empty and undefined metadata without truncation', () => {
    const trace: string[] = []

    const result = prepareMcpConnectionMetadata({
      client: createClient(trace, { instructions: '' }),
      maxInstructionLength: 0,
      formatCapabilities: () => 'summary',
      logDebug: message => trace.push(message),
    })

    expect(result).toEqual({
      capabilities: undefined,
      serverVersion: undefined,
      instructions: '',
    })
    expect(trace).toEqual([
      'capabilities',
      'version',
      'instructions',
      'Connection established with capabilities: summary',
    ])
  })

  test('keeps SDK, runtime, and logging implementations out of Application', async () => {
    const source = await Bun.file(
      new URL('./connectionMetadata.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('jsonStringify')
    expect(source).not.toContain('logMCPDebug')
  })
})
