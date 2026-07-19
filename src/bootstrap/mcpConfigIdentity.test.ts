import { describe, expect, test } from 'bun:test'
import * as identity from '../domain/mcp/configIdentity.js'
import * as infrastructure from '../infrastructure/mcp/configIdentity.js'
import * as legacy from '../services/mcp/config.js'
import * as composed from './mcpConfigIdentity.js'

describe('MCP config identity composition', () => {
  test('preserves historical config facade identities', () => {
    expect(legacy.getMcpServerSignature).toBe(
      composed.getMcpServerSignature,
    )
    expect(composed.getMcpServerSignature).toBe(
      infrastructure.getMcpServerSignature,
    )
    expect(legacy.unwrapCcrProxyUrl).toBe(identity.unwrapCcrProxyUrl)
  })

  test('keeps slow-operation serialization out of Domain', () => {
    expect(
      composed.getMcpServerSignature({
        command: 'node',
        args: ['server.js'],
      }),
    ).toBe('stdio:["node","server.js"]')
  })
})
