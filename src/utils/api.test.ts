import { describe, expect, test } from 'bun:test'
import { countToolDefinitionTokens } from '../bootstrap/apiToolSchemas.js'
import { TOOL_TOKEN_COUNT_OVERHEAD } from '../domain/tools/tokenCounting.js'

describe('legacy API schema composition', () => {
  test('preserves historical token-count compatibility exports', async () => {
    const api = await import('./api.js')
    const legacy = await import('./analyzeContext.js')

    expect(api.countToolDefinitionTokens).toBe(countToolDefinitionTokens)
    expect(legacy.countToolDefinitionTokens).toBe(countToolDefinitionTokens)
    expect(legacy.TOOL_TOKEN_COUNT_OVERHEAD).toBe(TOOL_TOKEN_COUNT_OVERHEAD)
  })
})
