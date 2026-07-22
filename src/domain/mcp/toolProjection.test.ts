import { describe, expect, test } from 'bun:test'
import {
  isIncludedMcpToolName,
  isMcpToolAlwaysLoaded,
  mcpToolInputToAutoClassifierInput,
  normalizeMcpToolSearchHint,
} from './toolProjection.js'

describe('MCP tool projection', () => {
  test('encodes classifier input in property order and falls back to the tool name', () => {
    expect(
      mcpToolInputToAutoClassifierInput(
        { query: 'status', count: 2, exact: false },
        'search',
      ),
    ).toBe('query=status count=2 exact=false')
    expect(mcpToolInputToAutoClassifierInput({}, 'search')).toBe('search')
  })

  test('preserves the established string coercion for nested and null input', () => {
    expect(
      mcpToolInputToAutoClassifierInput(
        { options: { limit: 2 }, cursor: null },
        'search',
      ),
    ).toBe('options=[object Object] cursor=null')
  })

  test('normalizes untrusted search hints to one nonempty line', () => {
    expect(normalizeMcpToolSearchHint('  search\n  project\tfiles  ')).toBe(
      'search project files',
    )
    expect(normalizeMcpToolSearchHint(' \n\t ')).toBeUndefined()
    expect(normalizeMcpToolSearchHint(42)).toBeUndefined()
  })

  test('requires an explicit boolean to force eager tool loading', () => {
    expect(isMcpToolAlwaysLoaded(true)).toBe(true)
    expect(isMcpToolAlwaysLoaded(false)).toBe(false)
    expect(isMcpToolAlwaysLoaded('true')).toBe(false)
  })

  test('filters IDE tools through the established allowlist', () => {
    expect(isIncludedMcpToolName('mcp__ide__executeCode')).toBe(true)
    expect(isIncludedMcpToolName('mcp__ide__getDiagnostics')).toBe(true)
    expect(isIncludedMcpToolName('mcp__ide__openFile')).toBe(false)
    expect(isIncludedMcpToolName('mcp__search__query')).toBe(true)
  })

  test('keeps the legacy client facade identity', async () => {
    const legacy = await import('../../services/mcp/client.js')
    expect(legacy.mcpToolInputToAutoClassifierInput).toBe(
      mcpToolInputToAutoClassifierInput,
    )
  })
})
