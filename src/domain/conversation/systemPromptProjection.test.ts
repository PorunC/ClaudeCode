import { describe, expect, test } from 'bun:test'
import { projectSystemPromptBlocks } from './systemPromptProjection.js'

const policy = (useGlobalCache: boolean, skip = false) => ({
  useGlobalCache,
  skipGlobalCacheForSystemPrompt: skip,
  cliPrefixes: new Set(['CLI PREFIX']),
  dynamicBoundary: 'BOUNDARY',
})

const prompt = [
  'x-anthropic-billing-header: test',
  'CLI PREFIX',
  'static one',
  'BOUNDARY',
  'dynamic one',
]

describe('system prompt projection domain rule', () => {
  test('keeps the default org-scoped fallback when global caching is disabled', () => {
    expect(projectSystemPromptBlocks(prompt, policy(false))).toEqual({
      blocks: [
        {
          text: 'x-anthropic-billing-header: test',
          cacheScope: null,
        },
        { text: 'CLI PREFIX', cacheScope: 'org' },
        { text: 'static one\n\nBOUNDARY\n\ndynamic one', cacheScope: 'org' },
      ],
      event: null,
    })
  })

  test('uses org-scoped blocks and removes the boundary for tool-based cache mode', () => {
    expect(projectSystemPromptBlocks(prompt, policy(true, true))).toEqual({
      blocks: [
        {
          text: 'x-anthropic-billing-header: test',
          cacheScope: null,
        },
        { text: 'CLI PREFIX', cacheScope: 'org' },
        { text: 'static one\n\ndynamic one', cacheScope: 'org' },
      ],
      event: { type: 'tool_based_cache', promptBlockCount: 5 },
    })
  })

  test('separates static and dynamic blocks around the global boundary', () => {
    expect(projectSystemPromptBlocks(prompt, policy(true))).toEqual({
      blocks: [
        {
          text: 'x-anthropic-billing-header: test',
          cacheScope: null,
        },
        { text: 'CLI PREFIX', cacheScope: null },
        { text: 'static one', cacheScope: 'global' },
        { text: 'dynamic one', cacheScope: null },
      ],
      event: {
        type: 'boundary_found',
        blockCount: 4,
        staticBlockLength: 10,
        dynamicBlockLength: 11,
      },
    })
  })

  test('reports a missing boundary before using the org-scoped fallback', () => {
    const result = projectSystemPromptBlocks(
      ['CLI PREFIX', 'content'],
      policy(true),
    )

    expect(result.blocks).toEqual([
      { text: 'CLI PREFIX', cacheScope: 'org' },
      { text: 'content', cacheScope: 'org' },
    ])
    expect(result.event).toEqual({
      type: 'missing_boundary',
      promptBlockCount: 2,
    })
  })
})
