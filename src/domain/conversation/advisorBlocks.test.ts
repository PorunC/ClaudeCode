import { describe, expect, test } from 'bun:test'
import { isAdvisorBlock } from './advisorBlocks.js'

describe('advisor block rules', () => {
  test('recognizes advisor tool uses and result variants', () => {
    expect(
      isAdvisorBlock({ type: 'server_tool_use', name: 'advisor' }),
    ).toBe(true)
    expect(isAdvisorBlock({ type: 'advisor_tool_result' })).toBe(true)
  })

  test('rejects other server tools and ordinary content', () => {
    expect(
      isAdvisorBlock({ type: 'server_tool_use', name: 'web_search' }),
    ).toBe(false)
    expect(isAdvisorBlock({ type: 'text' })).toBe(false)
  })

  test('preserves the legacy advisor facade identity', async () => {
    const legacy = await import('../../utils/advisor.js')

    expect(legacy.isAdvisorBlock).toBe(isAdvisorBlock)
  })
})
