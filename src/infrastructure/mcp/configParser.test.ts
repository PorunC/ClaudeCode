import { describe, expect, test } from 'bun:test'
import * as legacy from '../../services/mcp/config.js'
import {
  parseMcpConfig,
  parseMcpConfigFromFilePath,
} from './configParser.js'

describe('MCP configuration parser infrastructure', () => {
  test('preserves the historical config facade identities', () => {
    expect(legacy.parseMcpConfig).toBe(parseMcpConfig)
    expect(legacy.parseMcpConfigFromFilePath).toBe(
      parseMcpConfigFromFilePath,
    )
  })

  test('validates configs and preserves the requested scope', () => {
    const result = parseMcpConfig({
      configObject: {
        mcpServers: {
          server: { command: 'node', args: ['server.js'] },
        },
      },
      expandVars: false,
      scope: 'dynamic',
    })

    expect(result).toEqual({
      config: {
        mcpServers: {
          server: { command: 'node', args: ['server.js'] },
        },
      },
      errors: [],
    })
  })

  test('reports missing variables while retaining the original value', () => {
    const result = parseMcpConfig({
      configObject: {
        mcpServers: {
          server: {
            command: 'node',
            args: ['${MCP_PARSER_MISSING_VALUE}'],
          },
        },
      },
      expandVars: true,
      scope: 'project',
      filePath: 'settings.json',
    })

    expect(result.config?.mcpServers.server).toEqual({
      command: 'node',
      args: ['${MCP_PARSER_MISSING_VALUE}'],
    })
    expect(result.errors).toEqual([
      expect.objectContaining({
        file: 'settings.json',
        path: 'mcpServers.server',
        message: 'Missing environment variables: MCP_PARSER_MISSING_VALUE',
        mcpErrorMetadata: {
          scope: 'project',
          serverName: 'server',
          severity: 'warning',
        },
      }),
    ])
  })

  test('returns stable fatal errors for malformed and missing files', () => {
    const malformed = parseMcpConfigFromFilePath({
      filePath: '/tmp/mcp-parser-malformed.json',
      expandVars: false,
      scope: 'user',
    })
    expect(malformed.config).toBeNull()
    expect(malformed.errors[0]).toEqual(
      expect.objectContaining({
        message: 'MCP config file not found: /tmp/mcp-parser-malformed.json',
        mcpErrorMetadata: { scope: 'user', severity: 'fatal' },
      }),
    )
  })
})
