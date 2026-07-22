import { expect, test } from 'bun:test'
import { createMcpXaaIdpEnvironment } from './mcpXaaIdpEnvironment.js'

test('XAA IdP environment composition preserves the optional secret', () => {
  let secret: string | undefined = 'client-secret'
  const environment = createMcpXaaIdpEnvironment({
    getClientSecret: () => secret,
  })

  expect(environment.getClientSecret()).toBe('client-secret')
  secret = undefined
  expect(environment.getClientSecret()).toBeUndefined()
})

test('XAA IdP environment composition reads the current value on every call', () => {
  let secret: string | undefined = 'first-secret'
  const environment = createMcpXaaIdpEnvironment({
    getClientSecret: () => secret,
  })

  expect(environment.getClientSecret()).toBe('first-secret')
  secret = 'rotated-secret'
  expect(environment.getClientSecret()).toBe('rotated-secret')
})

test('XAA IdP command delegates secret access to Bootstrap', async () => {
  const source = await Bun.file(
    new URL('../commands/mcp/xaaIdpCommand.ts', import.meta.url),
  ).text()
  expect(source).not.toContain('process.env.MCP_XAA_IDP_CLIENT_SECRET')
  expect(source).toContain('mcpXaaIdpEnvironment')
})
