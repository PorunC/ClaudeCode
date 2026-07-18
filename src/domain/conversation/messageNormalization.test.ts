import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import { deriveUUID, normalizeMessages } from './messageNormalization.js'

const UUID = '12345678-1234-1234-1234-123456789abc'

describe('conversation message normalization', () => {
  test('derives stable child identities from the parent prefix', () => {
    expect(deriveUUID(UUID, 0)).toBe('12345678-1234-1234-1234-000000000000')
    expect(deriveUUID(UUID, 15)).toBe('12345678-1234-1234-1234-00000000000f')
  })

  test('splits assistant content and starts a deterministic identity chain', () => {
    const messages = [
      {
        type: 'assistant',
        uuid: UUID,
        timestamp: '2026-01-01T00:00:00.000Z',
        message: {
          role: 'assistant',
          content: [
            { type: 'text', text: 'first' },
            { type: 'text', text: 'second' },
          ],
        },
        requestId: 'request-1',
      },
      {
        type: 'user',
        uuid: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        timestamp: '2026-01-01T00:00:01.000Z',
        message: { role: 'user', content: 'follow-up' },
      },
    ] as Message[]

    const normalized = normalizeMessages(messages)

    expect(normalized).toHaveLength(3)
    expect(normalized[0]).toMatchObject({
      type: 'assistant',
      uuid: '12345678-1234-1234-1234-000000000000',
      message: {
        content: [{ type: 'text', text: 'first' }],
        context_management: null,
      },
      requestId: 'request-1',
    })
    expect(normalized[1]).toMatchObject({
      uuid: '12345678-1234-1234-1234-000000000001',
      message: { content: [{ type: 'text', text: 'second' }] },
    })
    expect(normalized[2]).toMatchObject({
      uuid: 'aaaaaaaa-aaaa-aaaa-aaaa-000000000000',
      message: { content: [{ type: 'text', text: 'follow-up' }] },
    })
  })

  test('projects user blocks with the established envelope and image IDs', () => {
    const source = {
      type: 'user',
      message: {
        role: 'user',
        content: [
          { type: 'text', text: 'hello' },
          { type: 'image', source: { type: 'base64', data: 'first' } },
          { type: 'image', source: { type: 'base64', data: 'second' } },
        ],
      },
      uuid: UUID,
      timestamp: '2026-01-01T00:00:00.000Z',
      isMeta: true,
      isVisibleInTranscriptOnly: true,
      isVirtual: true,
      isCompactSummary: true,
      summarizeMetadata: { messagesSummarized: 3 },
      toolUseResult: { value: 1 },
      mcpMeta: { _meta: { source: 'test' } },
      imagePasteIds: [7, 8],
      sourceToolAssistantUUID: 'source',
      permissionMode: 'plan',
      origin: { kind: 'test' },
      extra: 'not projected',
    } as Message

    const normalized = normalizeMessages([source])

    expect(normalized.map(message => message.uuid)).toEqual([
      '12345678-1234-1234-1234-000000000000',
      '12345678-1234-1234-1234-000000000001',
      '12345678-1234-1234-1234-000000000002',
    ])
    expect(normalized.map(message => message.imagePasteIds)).toEqual([
      undefined,
      [7],
      [8],
    ])
    expect(Object.keys(normalized[0]!)).toEqual([
      'type',
      'message',
      'isMeta',
      'isVisibleInTranscriptOnly',
      'isVirtual',
      'isCompactSummary',
      'summarizeMetadata',
      'uuid',
      'timestamp',
      'toolUseResult',
      'mcpMeta',
      'imagePasteIds',
      'sourceToolAssistantUUID',
      'permissionMode',
      'origin',
    ])
    expect(normalized[0]).toMatchObject({
      type: 'user',
      message: { role: 'user', content: [{ type: 'text', text: 'hello' }] },
      isMeta: true,
      isVisibleInTranscriptOnly: true,
      isVirtual: true,
      toolUseResult: { value: 1 },
      mcpMeta: { _meta: { source: 'test' } },
      origin: { kind: 'test' },
    })
    expect(normalized[0]).not.toHaveProperty('extra')
    expect(normalized[0]!.isCompactSummary).toBeUndefined()
    expect(normalized[0]!.summarizeMetadata).toBeUndefined()
    expect(normalized[0]!.sourceToolAssistantUUID).toBeUndefined()
    expect(normalized[0]!.permissionMode).toBeUndefined()
  })

  test('passes non-conversation envelopes through by identity', () => {
    const messages = [
      { type: 'attachment', uuid: 'attachment' },
      { type: 'progress', uuid: 'progress' },
      { type: 'system', uuid: 'system' },
    ] as Message[]

    const normalized = normalizeMessages(messages)

    expect(normalized).toEqual(messages)
    expect(normalized[0]).toBe(messages[0])
    expect(normalized[1]).toBe(messages[1])
    expect(normalized[2]).toBe(messages[2])
  })

  test('preserves the legacy message facade identities', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.deriveUUID).toBe(deriveUUID)
    expect(legacy.normalizeMessages).toBe(normalizeMessages)
  })
})
