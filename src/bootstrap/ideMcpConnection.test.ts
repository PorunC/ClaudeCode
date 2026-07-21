import { expect, test } from 'bun:test'
import {
  callIdeRpc,
  closeOpenDiffs,
  getConnectedIdeClient,
  getConnectedIdeName,
  getIdeClientName,
  hasAccessToIDEExtensionDiffFeature,
} from './ideMcpConnection.js'
import {
  callIdeRpc as compatibilityCallIdeRpc,
  closeOpenDiffs as compatibilityCloseOpenDiffs,
  getConnectedIdeClient as compatibilityGetConnectedIdeClient,
  getConnectedIdeName as compatibilityGetConnectedIdeName,
  getIdeClientName as compatibilityGetIdeClientName,
  hasAccessToIDEExtensionDiffFeature as compatibilityHasAccess,
} from '../utils/ide.js'

test('preserves every IDE MCP compatibility function identity', () => {
  expect(compatibilityCallIdeRpc).toBe(callIdeRpc)
  expect(compatibilityCloseOpenDiffs).toBe(closeOpenDiffs)
  expect(compatibilityGetConnectedIdeClient).toBe(getConnectedIdeClient)
  expect(compatibilityGetConnectedIdeName).toBe(getConnectedIdeName)
  expect(compatibilityGetIdeClientName).toBe(getIdeClientName)
  expect(compatibilityHasAccess).toBe(
    hasAccessToIDEExtensionDiffFeature,
  )
})

test('keeps MCP types, terminal reads, and RPC details out of compatibility', async () => {
  const compatibility = await Bun.file(
    new URL('../utils/ide.ts', import.meta.url),
  ).text()

  expect(compatibility).toContain('/bootstrap/ideMcpConnection.js')
  expect(compatibility).not.toContain('/services/mcp/client.js')
  expect(compatibility).not.toContain('/services/mcp/types.js')
  expect(compatibility).not.toContain('envDynamic')
  expect(compatibility).not.toContain("callIdeRpc('closeAllDiffTabs'")
  expect(compatibility).not.toContain(
    'export function getConnectedIdeClient',
  )
})

test('routes active consumers through the layered owners', async () => {
  const consumerUrls = [
    '../hooks/useDiffInIDE.ts',
    '../hooks/useIdeLogging.ts',
    '../hooks/useIdeAtMentioned.ts',
    '../hooks/useIdeSelection.ts',
    '../hooks/usePromptsFromClaudeInChrome.tsx',
    '../screens/REPL.tsx',
    '../components/Settings/Config.tsx',
    '../utils/attachments.ts',
  ]
  const consumers = await Promise.all(
    consumerUrls.map(path =>
      Bun.file(new URL(path, import.meta.url)).text(),
    ),
  )
  for (const consumer of consumers) {
    expect(consumer).toContain('/bootstrap/ideMcpConnection.js')
  }

  const [settingsStatus, legacyStatus] = await Promise.all([
    Bun.file(new URL('./settingsIdeStatus.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/status.tsx', import.meta.url)).text(),
  ])
  expect(settingsStatus).toContain("from './ideMcpConnection.js'")
  expect(legacyStatus).not.toContain('getIdeClientName')

  const diagnostics = await Bun.file(
    new URL(
      '../infrastructure/diagnostics/ideDiagnosticTracker.ts',
      import.meta.url,
    ),
  ).text()
  expect(diagnostics).toContain('/domain/ide/mcpConnection.js')
  expect(diagnostics).toContain('/ide/rpcClient.js')
  expect(diagnostics).not.toContain('/utils/ide.js')
  expect(diagnostics).not.toContain('/services/mcp/client.js')
})
