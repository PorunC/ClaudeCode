import { describe, expect, test } from 'bun:test'
import {
  getCycleMetricRegressions,
  isMcpConfigFacadeImportAllowed,
} from './check-architecture.js'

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

describe('architecture cycle regression policy', () => {
  const baseline = {
    staticCyclicNodes: 120,
    staticLargestCycle: 120,
    allCyclicNodes: 342,
    allLargestCycle: 342,
  }

  test('allows a large component to split when cyclic coverage shrinks', () => {
    expect(
      getCycleMetricRegressions(
        {
          staticCyclicNodes: 87,
          staticLargestCycle: 87,
          allCyclicNodes: 293,
          allLargestCycle: 291,
        },
        baseline,
      ),
    ).toEqual([])
  })

  test('rejects expanded cyclic coverage and a larger component', () => {
    expect(
      getCycleMetricRegressions(
        {
          staticCyclicNodes: 121,
          staticLargestCycle: 120,
          allCyclicNodes: 342,
          allLargestCycle: 343,
        },
        baseline,
      ),
    ).toEqual([
      'static cyclic nodes: 120 -> 121',
      'largest all-import cycle: 342 -> 343',
    ])
  })
})
