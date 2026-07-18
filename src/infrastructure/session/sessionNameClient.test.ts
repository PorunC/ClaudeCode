import { describe, expect, test } from 'bun:test'
import {
  requestGeneratedSessionName,
  type SessionNameClientDependencies,
} from './sessionNameClient.js'

describe('session name infrastructure client', () => {
  test('sends the established Haiku request and extracts response text', async () => {
    const signal = new AbortController().signal
    let request: Parameters<SessionNameClientDependencies['query']>[0] | undefined
    const result = await requestGeneratedSessionName(
      'conversation text',
      signal,
      {
        query: (async value => {
          request = value
          return {
            message: {
              content: [{ type: 'text', text: '{"name":"fix-login-bug"}' }],
            },
          } as never
        }) as SessionNameClientDependencies['query'],
        extractText: blocks =>
          (blocks[0] as { type: 'text'; text: string }).text,
      },
    )

    expect(result).toBe('{"name":"fix-login-bug"}')
    expect(request).toMatchObject({
      userPrompt: 'conversation text',
      signal,
      outputFormat: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: { name: { type: 'string' } },
          required: ['name'],
          additionalProperties: false,
        },
      },
      options: {
        querySource: 'rename_generate_name',
        agents: [],
        isNonInteractiveSession: false,
        hasAppendSystemPrompt: false,
        mcpTools: [],
      },
    })
    expect(request?.systemPrompt).toEqual([
      'Generate a short kebab-case name (2-4 words) that captures the main topic of this conversation. Use lowercase words separated by hyphens. Examples: "fix-login-bug", "add-auth-feature", "refactor-api-client", "debug-test-failures". Return JSON with a "name" field.',
    ])
  })
})
