import { describe, expect, test } from 'bun:test'
import type { TranscriptMessage } from '../../types/logs.js'
import { serializeTranscriptMessages } from './transcriptSerialization.js'

describe('session transcript serialization', () => {
  test('removes chain-only fields and preserves the serialized message', () => {
    const message = {
      type: 'user',
      uuid: 'message-1',
      parentUuid: 'parent-1',
      logicalParentUuid: 'logical-parent-1',
      isSidechain: true,
      cwd: '/workspace',
      userType: 'external',
      sessionId: 'session-1',
      timestamp: '2026-01-01T00:00:00.000Z',
      version: '1.0.0',
      message: { content: 'hello' },
    } as TranscriptMessage

    expect(serializeTranscriptMessages([message])).toEqual([
      {
        type: 'user',
        uuid: 'message-1',
        logicalParentUuid: 'logical-parent-1',
        cwd: '/workspace',
        userType: 'external',
        sessionId: 'session-1',
        timestamp: '2026-01-01T00:00:00.000Z',
        version: '1.0.0',
        message: { content: 'hello' },
      },
    ])
  })

  test('does not mutate transcript messages', () => {
    const message = {
      type: 'user',
      uuid: 'message-1',
      parentUuid: null,
      isSidechain: false,
      cwd: '/workspace',
      userType: 'external',
      sessionId: 'session-1',
      timestamp: '2026-01-01T00:00:00.000Z',
      version: '1.0.0',
      message: { content: 'hello' },
    } as TranscriptMessage

    const [serialized] = serializeTranscriptMessages([message])

    expect(serialized).not.toBe(message)
    expect(message.parentUuid).toBeNull()
    expect(message.isSidechain).toBe(false)
  })

  test('projects an empty transcript to an empty list', () => {
    expect(serializeTranscriptMessages([])).toEqual([])
  })
})
