import { describe, expect, test } from 'bun:test'
import { getQueuedCommandMessages } from './queuedCommandMessages.js'

describe('queued command message composition', () => {
  test('constructs a visible wrapped message with the supplied UUID', () => {
    const messages = getQueuedCommandMessages({
      prompt: 'payload',
      source_uuid: 'source-1',
    })

    expect(messages).toHaveLength(1)
    expect(messages[0]!.uuid).toBe('source-1')
    expect(messages[0]!.isMeta).toBeUndefined()
    expect(messages[0]!.origin).toBeUndefined()
    expect(messages[0]!.message.content).toBe(
      '<system-reminder>\n' +
        "The user sent a new message while you were working:\npayload\n\nIMPORTANT: After completing your current task, you MUST address the user's message above. Do not ignore it.\n" +
        '</system-reminder>',
    )
  })

  test('constructs a hidden legacy task notification', () => {
    const message = getQueuedCommandMessages({
      prompt: 'finished',
      commandMode: 'task-notification',
    })[0]!

    expect(message.isMeta).toBe(true)
    expect(message.origin).toEqual({ kind: 'task-notification' })
    expect(message.message.content).toBe(
      '<system-reminder>\nA background agent completed a task:\nfinished\n</system-reminder>',
    )
  })

  test('wraps projected text blocks while preserving image content', () => {
    const image = {
      type: 'image',
      source: {
        type: 'base64',
        media_type: 'image/png',
        data: 'image-data',
      },
    }
    const message = getQueuedCommandMessages({
      prompt: [{ type: 'text', text: 'payload' }, image],
    })[0]!

    expect(message.message.content).toEqual([
      {
        type: 'text',
        text:
          '<system-reminder>\n' +
          "The user sent a new message while you were working:\npayload\n\nIMPORTANT: After completing your current task, you MUST address the user's message above. Do not ignore it.\n" +
          '</system-reminder>',
      },
      image,
    ])
  })
})
