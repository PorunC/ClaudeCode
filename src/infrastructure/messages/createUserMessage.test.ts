import { describe, expect, test } from 'bun:test'
import { NO_CONTENT_MESSAGE } from '../../constants/messages.js'
import { createUserMessage } from './createUserMessage.js'

describe('user message infrastructure factory', () => {
  test('preserves supplied identity, timestamp, and metadata', () => {
    const message = createUserMessage({
      content: 'hello',
      uuid: '00000000-0000-0000-0000-000000000001',
      timestamp: '2026-01-02T03:04:05.000Z',
      isMeta: true,
      origin: { kind: 'test' },
    })

    expect(message).toMatchObject({
      type: 'user',
      message: { role: 'user', content: 'hello' },
      uuid: '00000000-0000-0000-0000-000000000001',
      timestamp: '2026-01-02T03:04:05.000Z',
      isMeta: true,
      origin: { kind: 'test' },
    })
  })

  test('substitutes the established placeholder for empty content', () => {
    expect(createUserMessage({ content: '' }).message.content).toBe(
      NO_CONTENT_MESSAGE,
    )
  })

  test('preserves the legacy message facade identity', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.createUserMessage).toBe(createUserMessage)
  })
})
