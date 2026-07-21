import { describe, expect, test } from 'bun:test'
import {
  createCloseOpenDiffsUseCase,
  createIdeMcpConnectionQueries,
} from './ideMcpConnection.js'

describe('IDE MCP connection queries', () => {
  test('uses IDE transport names before terminal fallback', () => {
    const queries = createIdeMcpConnectionQueries({
      isSupportedTerminal: () => true,
      getTerminalName: () => 'vscode',
      formatIdeDisplayName: terminal => `terminal:${terminal}`,
    })

    expect(
      queries.getIdeClientName({
        name: 'ide',
        type: 'connected',
        config: { type: 'sse-ide', ideName: 'Cursor' },
      }),
    ).toBe('Cursor')
    expect(
      queries.getIdeClientName({
        name: 'ide',
        type: 'connected',
        config: { type: 'ws-ide', ideName: 'Windsurf' },
      }),
    ).toBe('Windsurf')
    expect(
      queries.getIdeClientName({
        name: 'ide',
        type: 'failed',
        config: { type: 'stdio' },
      }),
    ).toBe('terminal:vscode')
  })

  test('preserves terminal fallback with and without a connected client', () => {
    const supported = createIdeMcpConnectionQueries({
      isSupportedTerminal: () => true,
      getTerminalName: () => 'intellij',
      formatIdeDisplayName: terminal => `terminal:${terminal}`,
    })
    const unsupported = createIdeMcpConnectionQueries({
      isSupportedTerminal: () => false,
      getTerminalName: () => 'vscode',
      formatIdeDisplayName: terminal => `terminal:${terminal}`,
    })

    expect(supported.getConnectedIdeName([])).toBe('terminal:intellij')
    expect(unsupported.getConnectedIdeName([])).toBeNull()
  })

  test('does not replace a malformed recognized IDE transport name', () => {
    const queries = createIdeMcpConnectionQueries({
      isSupportedTerminal: () => true,
      getTerminalName: () => 'vscode',
      formatIdeDisplayName: () => 'VS Code',
    })

    expect(
      queries.getIdeClientName({
        name: 'ide',
        type: 'connected',
        config: { type: 'sse-ide' },
      }),
    ).toBeUndefined()
  })
})

describe('close open IDE diffs', () => {
  test('delegates once and suppresses RPC failures', async () => {
    const clients: string[] = []
    const successful = createCloseOpenDiffsUseCase<string>({
      closeAllDiffTabs: async client => {
        clients.push(client)
      },
    })
    const failed = createCloseOpenDiffsUseCase<string>({
      closeAllDiffTabs: async () => {
        throw new Error('unsupported')
      },
    })

    await successful('ide-client')
    await expect(failed('old-client')).resolves.toBeUndefined()
    expect(clients).toEqual(['ide-client'])
  })
})
