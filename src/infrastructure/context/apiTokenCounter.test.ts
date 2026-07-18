import type Anthropic from '@anthropic-ai/sdk'
import { describe, expect, test } from 'bun:test'
import {
  buildBedrockTokenCountRequestBody,
  hasThinkingBlocks,
  requestAnthropicFallbackTokenCount,
  requestAnthropicTokenCount,
  requestBedrockTokenCount,
  stripToolSearchFieldsFromMessages,
  type BedrockTokenCountRuntime,
  type TokenCountRequest,
} from './apiTokenCounter.js'

const baseRequest: TokenCountRequest = {
  model: 'claude-test',
  messages: [],
  tools: [],
  betas: [],
  containsThinking: false,
}

describe('API token counter infrastructure', () => {
  test('detects thinking blocks only in assistant content', () => {
    expect(
      hasThinkingBlocks([
        { role: 'user', content: 'thinking' },
        {
          role: 'assistant',
          content: [{ type: 'thinking', thinking: 'work', signature: 'sig' }],
        },
      ]),
    ).toBe(true)
    expect(
      hasThinkingBlocks([{ role: 'assistant', content: 'plain response' }]),
    ).toBe(false)
  })

  test('removes tool-search-only request and result fields', () => {
    const messages = stripToolSearchFieldsFromMessages([
      {
        role: 'assistant',
        content: [
          {
            type: 'tool_use',
            id: 'tool-1',
            name: 'Read',
            input: { path: 'a.ts' },
            caller: { type: 'direct' },
          } as never,
        ],
      },
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-1',
            content: [
              { type: 'tool_reference', tool_name: 'Read' },
              { type: 'text', text: 'result' },
            ],
          } as never,
        ],
      },
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-2',
            content: [{ type: 'tool_reference', tool_name: 'Write' }],
          } as never,
        ],
      },
    ])

    expect(messages).toEqual([
      {
        role: 'assistant',
        content: [
          {
            type: 'tool_use',
            id: 'tool-1',
            name: 'Read',
            input: { path: 'a.ts' },
          },
        ],
      },
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-1',
            content: [{ type: 'text', text: 'result' }],
          },
        ],
      },
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-2',
            content: [{ type: 'text', text: '[tool references]' }],
          },
        ],
      },
    ])
  })

  test('sends the established Anthropic countTokens request', async () => {
    let captured: unknown
    const client = {
      beta: {
        messages: {
          countTokens: async (request: unknown) => {
            captured = request
            return { input_tokens: 123 }
          },
        },
      },
    } as unknown as Anthropic

    expect(
      await requestAnthropicTokenCount(client, {
        ...baseRequest,
        tools: [{ name: 'Read', input_schema: { type: 'object' } }],
        betas: ['allowed-beta'],
        containsThinking: true,
      }),
    ).toBe(123)
    expect(captured).toEqual({
      model: 'claude-test',
      messages: [{ role: 'user', content: 'foo' }],
      tools: [{ name: 'Read', input_schema: { type: 'object' } }],
      betas: ['allowed-beta'],
      thinking: { type: 'enabled', budget_tokens: 1024 },
    })

    const invalidClient = {
      beta: {
        messages: {
          countTokens: async () => ({ input_tokens: '123' }),
        },
      },
    } as unknown as Anthropic
    expect(
      await requestAnthropicTokenCount(invalidClient, baseRequest),
    ).toBeNull()
  })

  test('preserves fallback request overrides and sums cache usage', async () => {
    let captured: unknown
    const client = {
      beta: {
        messages: {
          create: async (request: unknown) => {
            captured = request
            return {
              usage: {
                input_tokens: 10,
                cache_creation_input_tokens: 20,
                cache_read_input_tokens: 30,
              },
            }
          },
        },
      },
    } as unknown as Anthropic

    const count = await requestAnthropicFallbackTokenCount(client, {
      ...baseRequest,
      messages: [{ role: 'user', content: 'count' }],
      betas: ['allowed-beta'],
      containsThinking: true,
      metadata: { user_id: 'session' },
      extraBody: { max_tokens: 7, custom: true },
    })

    expect(count).toBe(60)
    expect(captured).toEqual({
      model: 'claude-test',
      max_tokens: 7,
      messages: [{ role: 'user', content: 'count' }],
      tools: undefined,
      betas: ['allowed-beta'],
      metadata: { user_id: 'session' },
      custom: true,
      thinking: { type: 'enabled', budget_tokens: 1024 },
    })
  })

  test('builds and sends the established Bedrock CountTokens request', async () => {
    const events: string[] = []
    let commandInput: unknown
    const runtime: BedrockTokenCountRuntime = {
      createClient: async () => {
        events.push('client')
        return {
          send: async command => {
            events.push('send')
            commandInput = command
            return { inputTokens: 77 }
          },
        }
      },
      resolveModelId: async model => {
        events.push(`model:${model}`)
        return 'anthropic.backing-model'
      },
      createCommand: async input => {
        events.push('command')
        return input
      },
      stringify: JSON.stringify,
      encode: value => new TextEncoder().encode(value),
      reportError: error => {
        throw error
      },
    }
    const request = {
      ...baseRequest,
      model: 'profile.test',
      betas: ['bedrock-beta'],
      containsThinking: true,
    }

    expect(buildBedrockTokenCountRequestBody(request)).toEqual({
      anthropic_version: 'bedrock-2023-05-31',
      messages: [{ role: 'user', content: 'foo' }],
      max_tokens: 2048,
      anthropic_beta: ['bedrock-beta'],
      thinking: { type: 'enabled', budget_tokens: 1024 },
    })
    expect(await requestBedrockTokenCount(request, runtime)).toBe(77)
    expect(events).toEqual([
      'client',
      'model:profile.test',
      'command',
      'send',
    ])
    expect(commandInput).toMatchObject({
      modelId: 'anthropic.backing-model',
    })
    const body = (
      commandInput as { input: { invokeModel: { body: Uint8Array } } }
    ).input.invokeModel.body
    expect(JSON.parse(new TextDecoder().decode(body))).toEqual(
      buildBedrockTokenCountRequestBody(request),
    )
  })

  test('reports Bedrock failures and preserves the null fallback', async () => {
    const error = new Error('Bedrock unavailable')
    let reported: unknown
    const runtime: BedrockTokenCountRuntime = {
      createClient: async () => {
        throw error
      },
      resolveModelId: async () => 'model',
      createCommand: async input => input,
      stringify: JSON.stringify,
      encode: value => new TextEncoder().encode(value),
      reportError: value => {
        reported = value
      },
    }

    expect(await requestBedrockTokenCount(baseRequest, runtime)).toBeNull()
    expect(reported).toBe(error)
  })
})
