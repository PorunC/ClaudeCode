import { describe, expect, test } from 'bun:test'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import type { Message } from '../types/message.js'
import type { Attachment } from '../utils/attachments.js'
import {
  normalizeAttachmentForAPI,
  normalizeMessagesForAPI,
} from './apiMessageNormalization.js'

describe('API message normalization composition', () => {
  test('filters non-API messages and merges newly adjacent user turns', () => {
    const first = createUserMessage({
      content: 'first',
      uuid: 'user-1',
      timestamp: '2026-01-01T00:00:00.000Z',
    })
    const progress = {
      type: 'progress',
      uuid: 'progress-1',
    } as Message
    const second = createUserMessage({
      content: 'second',
      uuid: 'user-2',
      timestamp: '2026-01-01T00:00:01.000Z',
    })

    const result = normalizeMessagesForAPI([first, progress, second])

    expect(result).toHaveLength(1)
    expect(result[0]?.type).toBe('user')
    expect(result[0]?.message.content).toEqual([
      { type: 'text', text: 'first\n' },
      { type: 'text', text: 'second' },
    ])
  })

  test('projects attachment content through the composed compatibility handlers', () => {
    const attachment = {
      type: 'relevant_memories',
      memories: [
        {
          path: '/memory.md',
          content: 'Remember this fact.',
          mtimeMs: 0,
          header: 'Memory header',
        },
      ],
    } satisfies Attachment

    const result = normalizeAttachmentForAPI(attachment)

    expect(result).toHaveLength(1)
    expect(result[0]?.message.content).toBe(
      '<system-reminder>\n' +
        'Memory header\n\n' +
        'Remember this fact.\n' +
        '</system-reminder>',
    )
  })

  test('preserves both legacy message facade identities', async () => {
    const legacy = await import('../utils/messages.js')

    expect(legacy.normalizeMessagesForAPI).toBe(normalizeMessagesForAPI)
    expect(legacy.normalizeAttachmentForAPI).toBe(normalizeAttachmentForAPI)
  })
})
