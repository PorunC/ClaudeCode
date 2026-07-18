import { describe, expect, test } from 'bun:test'
import { TOOL_TOKEN_COUNT_OVERHEAD } from '../domain/tools/tokenCounting.js'
import { countToolDefinitionTokens } from './api.js'

describe('legacy API schema composition', () => {
  test('preserves analyzeContext token-count compatibility exports', async () => {
    const legacy = await import('./analyzeContext.js')

    expect(legacy.countToolDefinitionTokens).toBe(countToolDefinitionTokens)
    expect(legacy.TOOL_TOKEN_COUNT_OVERHEAD).toBe(TOOL_TOKEN_COUNT_OVERHEAD)
  })
})
