import { describe, expect, test } from 'bun:test'
import { isMcpConfigFacadeImportAllowed } from './check-architecture.js'

describe('MCP compatibility facade import policy', () => {
  test('rejects production modules regardless of source extension', () => {
    expect(isMcpConfigFacadeImportAllowed('src/main.tsx')).toBeFalse()
    expect(
      isMcpConfigFacadeImportAllowed('src/services/mcp/client.ts'),
    ).toBeFalse()
    expect(isMcpConfigFacadeImportAllowed('src/legacy.js')).toBeFalse()
    expect(isMcpConfigFacadeImportAllowed('src/legacy.jsx')).toBeFalse()
  })

  test('allows compatibility assertions in TypeScript test modules', () => {
    expect(
      isMcpConfigFacadeImportAllowed(
        'src/bootstrap/mcpConfigScopes.test.ts',
      ),
    ).toBeTrue()
    expect(
      isMcpConfigFacadeImportAllowed(
        'src/bootstrap/mcpConfigScopes.test.tsx',
      ),
    ).toBeTrue()
  })
})
