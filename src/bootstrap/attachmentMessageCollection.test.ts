import { describe, expect, test } from 'bun:test'
import { _resetForTesting } from '../services/analytics/index.js'
import { collectAttachmentMessagesForTurn } from './attachmentMessageCollection.js'

describe('attachment message collection composition', () => {
  test('binds telemetry and the established attachment envelope', async () => {
    _resetForTesting()
    try {
      const attachment = { type: 'test_attachment', value: 1 }
      const messages: unknown[] = []
      for await (const message of collectAttachmentMessagesForTurn(async () => [
        attachment,
      ])) {
        messages.push(message)
      }

      expect(messages).toHaveLength(1)
      expect(messages[0]).toMatchObject({
        type: 'attachment',
        attachment,
      })
      expect(typeof (messages[0] as { uuid: unknown }).uuid).toBe('string')
      expect(
        Number.isNaN(
          Date.parse((messages[0] as { timestamp: string }).timestamp),
        ),
      ).toBe(false)
    } finally {
      _resetForTesting()
    }
  })
})
