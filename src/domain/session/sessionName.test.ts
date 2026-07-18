import { describe, expect, test } from 'bun:test'
import {
  extractConversationText,
  parseGeneratedSessionName,
} from './sessionName.js'

describe('session name domain rules', () => {
  test('extracts only visible human conversation text', () => {
    expect(
      extractConversationText([
        { type: 'system', message: { content: 'system' } },
        { type: 'user', isMeta: true, message: { content: 'meta' } },
        {
          type: 'user',
          origin: { kind: 'task-notification' },
          message: { content: 'generated' },
        },
        {
          type: 'user',
          origin: { kind: 'human' },
          message: { content: 'first' },
        },
        {
          type: 'assistant',
          message: {
            content: [
              { type: 'thinking', thinking: 'hidden' },
              { type: 'text', text: 'second' },
            ],
          },
        },
      ]),
    ).toBe('first\nsecond')
  })

  test('tail-slices long conversations to the established limit', () => {
    const recent = 'b'.repeat(1000)
    expect(
      extractConversationText([
        { type: 'user', message: { content: `old-${'a'.repeat(50)}` } },
        { type: 'assistant', message: { content: recent } },
      ]),
    ).toBe(recent)
  })

  test('accepts only response objects with a string name field', () => {
    expect(parseGeneratedSessionName({ name: 'fix-login-bug' })).toBe(
      'fix-login-bug',
    )
    expect(parseGeneratedSessionName({ name: 1 })).toBeNull()
    expect(parseGeneratedSessionName(null)).toBeNull()
  })

  test('preserves the legacy session-title facade identity', async () => {
    const legacy = await import('../../utils/sessionTitle.js')
    expect(legacy.extractConversationText).toBe(extractConversationText)
  })
})
