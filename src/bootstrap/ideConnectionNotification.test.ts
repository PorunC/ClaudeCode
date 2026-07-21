import { expect, test } from 'bun:test'
import { notifyIdeConnected } from '../infrastructure/ide/connectionNotification.js'
import { notifyIdeConnected as serviceCompatibilityNotify } from '../services/mcp/ideConnectionNotification.js'
import { maybeNotifyIDEConnected } from '../utils/ide.js'

test('preserves the legacy IDE notification export identities', () => {
  expect(serviceCompatibilityNotify).toBe(notifyIdeConnected)
  expect(maybeNotifyIDEConnected).toBe(notifyIdeConnected)
})

test('keeps MCP notification details in the infrastructure adapter', async () => {
  const infrastructureSpecifier = [
    '..',
    '..',
    'infrastructure',
    'ide',
    'connectionNotification.js',
  ].join('/')
  const legacySpecifier = ['.', 'ideConnectionNotification.js'].join(
    '/',
  )
  const [adapterSource, serviceFacadeSource, mcpClientSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../infrastructure/ide/connectionNotification.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL(
          '../services/mcp/ideConnectionNotification.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL('../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

  expect(adapterSource).toContain('@modelcontextprotocol/sdk')
  expect(adapterSource).toContain('process.pid')
  expect(serviceFacadeSource).toContain(infrastructureSpecifier)
  expect(serviceFacadeSource).not.toContain('@modelcontextprotocol/sdk')
  expect(serviceFacadeSource).not.toContain('process.pid')
  expect(mcpClientSource).toContain(
    `from '${infrastructureSpecifier}'`,
  )
  expect(mcpClientSource).not.toContain(
    `from '${legacySpecifier}'`,
  )
})
