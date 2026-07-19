import { describe, expect, test } from 'bun:test'
import { createAttachmentMessage } from './createAttachmentMessage.js'

describe('attachment message infrastructure factory', () => {
  test('wraps the original payload in the established message envelope', () => {
    const attachment = {
      type: 'test_attachment',
      content: 'payload',
    }
    const message = createAttachmentMessage(attachment)

    expect(message).toMatchObject({
      type: 'attachment',
      attachment,
    })
    expect(message.attachment).toBe(attachment)
    expect(typeof message.uuid).toBe('string')
    expect(Number.isNaN(Date.parse(message.timestamp as string))).toBe(false)
  })

  test('preserves the historical attachment facade identity', async () => {
    const legacy = await import('../../utils/attachments.js')

    expect(legacy.createAttachmentMessage).toBe(createAttachmentMessage)
  })
})
