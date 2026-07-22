import { expect, test } from 'bun:test'
import type { InsightsModelClientSystem } from './insightsModelClient.js'
import { createInsightsModelClient } from './insightsModelClient.js'

test('builds the non-streaming insights query contract and extracts text', async () => {
  const requests: unknown[] = []
  const system: InsightsModelClientSystem = {
    query: async request => {
      requests.push(request)
      return {
        message: {
          content: [
            { type: 'text', text: 'model answer' },
          ],
        },
      } as never
    },
  }
  const result = await createInsightsModelClient(system).run(
    'prompt',
    'claude-opus',
    4096,
  )

  expect(result).toBe('model answer')
  const request = requests[0] as {
    systemPrompt: unknown
    userPrompt: string
    signal: AbortSignal
    options: Record<string, unknown>
  }
  expect(request.systemPrompt).toEqual([])
  expect(request.userPrompt).toBe('prompt')
  expect(request.signal).toBeInstanceOf(AbortSignal)
  expect(request.options).toEqual({
    model: 'claude-opus',
    querySource: 'insights',
    agents: [],
    isNonInteractiveSession: true,
    hasAppendSystemPrompt: false,
    mcpTools: [],
    maxOutputTokensOverride: 4096,
  })
})

test('preserves query failures for the caller to classify', async () => {
  const client = createInsightsModelClient({
    query: async () => {
      throw new Error('api unavailable')
    },
  })
  await expect(client.run('prompt', 'model', 500)).rejects.toThrow(
    'api unavailable',
  )
})
