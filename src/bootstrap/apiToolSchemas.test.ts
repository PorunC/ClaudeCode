import { afterEach, describe, expect, test } from 'bun:test'
import type { Tool } from '../Tool.js'
import { clearToolSchemaCache } from '../utils/toolSchemaCache.js'
import {
  countToolDefinitionTokens,
  toolToAPISchema,
} from './apiToolSchemas.js'

afterEach(() => clearToolSchemaCache())

function createTool(name: string, prompt: () => Promise<string>): Tool {
  return {
    name,
    inputJSONSchema: {
      type: 'object',
      properties: { value: { type: 'string' } },
    },
    prompt,
  } as unknown as Tool
}

function options(tool: Tool) {
  return {
    getToolPermissionContext: async () => ({ mode: 'default' }) as never,
    tools: [tool],
    agents: [],
  }
}

describe('API Tool schema composition', () => {
  test('caches the stable base while applying per-request overlays', async () => {
    let promptCalls = 0
    const tool = createTool('SchemaCacheTest', async () => {
      promptCalls += 1
      return 'cached description'
    })

    const deferred = await toolToAPISchema(tool, {
      ...options(tool),
      deferLoading: true,
      cacheControl: { type: 'ephemeral', scope: 'org' },
    })
    const eager = await toolToAPISchema(tool, options(tool))

    expect(promptCalls).toBe(1)
    expect(deferred).toMatchObject({
      name: 'SchemaCacheTest',
      description: 'cached description',
      defer_loading: true,
      cache_control: { type: 'ephemeral', scope: 'org' },
    })
    expect(eager).toMatchObject({
      name: 'SchemaCacheTest',
      description: 'cached description',
    })
    expect('defer_loading' in eager).toBe(false)
    expect('cache_control' in eager).toBe(false)
  })

  test('preserves the experimental beta kill switch and cache control', async () => {
    const previous = process.env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS
    process.env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS = '1'
    try {
      const tool = createTool('BetaKillSwitchTest', async () => 'beta tool')
      const schema = await toolToAPISchema(tool, {
        ...options(tool),
        deferLoading: true,
        cacheControl: { type: 'ephemeral', ttl: '1h' },
      })

      expect(schema).toMatchObject({
        name: 'BetaKillSwitchTest',
        cache_control: { type: 'ephemeral', ttl: '1h' },
      })
      expect('defer_loading' in schema).toBe(false)
      expect('eager_input_streaming' in schema).toBe(false)
      expect('strict' in schema).toBe(false)
    } finally {
      if (previous === undefined) {
        delete process.env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS
      } else {
        process.env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS = previous
      }
    }
  })

  test('preserves both compatibility facades on the Bootstrap owner', async () => {
    const legacyApi = await import('../utils/api.js')
    const legacyAnalysis = await import('../utils/analyzeContext.js')

    expect(legacyApi.toolToAPISchema).toBe(toolToAPISchema)
    expect(legacyApi.countToolDefinitionTokens).toBe(
      countToolDefinitionTokens,
    )
    expect(legacyAnalysis.countToolDefinitionTokens).toBe(
      countToolDefinitionTokens,
    )
  })
})
