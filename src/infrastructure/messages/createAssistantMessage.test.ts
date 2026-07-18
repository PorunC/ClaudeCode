import { describe, expect, test } from 'bun:test'
import { NO_CONTENT_MESSAGE } from '../../domain/conversation/messageText.js'
import { SYNTHETIC_MODEL } from '../../domain/model/identity.js'
import {
  createAssistantAPIErrorMessage,
  createAssistantMessage,
} from './createAssistantMessage.js'

describe('assistant message infrastructure factory', () => {
  test('creates the complete synthetic assistant envelope', () => {
    const message = createAssistantMessage({ content: 'hello' })

    expect(message).toMatchObject({
      type: 'assistant',
      message: {
        model: SYNTHETIC_MODEL,
        role: 'assistant',
        stop_reason: 'stop_sequence',
        stop_sequence: '',
        type: 'message',
        content: [{ type: 'text', text: 'hello' }],
        usage: {
          input_tokens: 0,
          output_tokens: 0,
          cache_creation_input_tokens: 0,
          cache_read_input_tokens: 0,
          server_tool_use: {
            web_search_requests: 0,
            web_fetch_requests: 0,
          },
          service_tier: null,
          cache_creation: {
            ephemeral_1h_input_tokens: 0,
            ephemeral_5m_input_tokens: 0,
          },
          inference_geo: null,
          iterations: null,
          speed: null,
        },
        context_management: null,
      },
      isApiErrorMessage: false,
    })
    expect(message.uuid).toBeString()
    expect(message.message?.id).toBeString()
    expect(message.uuid).not.toBe(message.message?.id)
    expect(Number.isNaN(Date.parse(message.timestamp as string))).toBe(false)
  })

  test('preserves blocks, usage, virtual state, and empty placeholders', () => {
    const content = [{ type: 'text' as const, text: 'block' }]
    const usage = {
      input_tokens: 1,
      output_tokens: 2,
      cache_creation_input_tokens: 3,
      cache_read_input_tokens: 4,
      server_tool_use: { web_search_requests: 0, web_fetch_requests: 0 },
      service_tier: null,
      cache_creation: {
        ephemeral_1h_input_tokens: 0,
        ephemeral_5m_input_tokens: 0,
      },
      inference_geo: null,
      iterations: null,
      speed: null,
    }
    const message = createAssistantMessage({ content, usage, isVirtual: true })

    expect(message.message?.content).toBe(content)
    expect(message.message?.usage).toBe(usage)
    expect(message.isVirtual).toBe(true)
    expect(createAssistantMessage({ content: '' }).message?.content).toEqual([
      { type: 'text', text: NO_CONTENT_MESSAGE },
    ])
  })

  test('preserves API error metadata and legacy facade identities', async () => {
    const message = createAssistantAPIErrorMessage({
      content: '',
      apiError: 'max_output_tokens',
      error: 'max_output_tokens',
      errorDetails: 'details',
    })

    expect(message).toMatchObject({
      message: { content: [{ type: 'text', text: NO_CONTENT_MESSAGE }] },
      isApiErrorMessage: true,
      apiError: 'max_output_tokens',
      error: 'max_output_tokens',
      errorDetails: 'details',
    })

    const legacy = await import('../../utils/messages.js')
    expect(legacy.createAssistantMessage).toBe(createAssistantMessage)
    expect(legacy.createAssistantAPIErrorMessage).toBe(
      createAssistantAPIErrorMessage,
    )
    expect(legacy.SYNTHETIC_MODEL).toBe(SYNTHETIC_MODEL)
  })
})
