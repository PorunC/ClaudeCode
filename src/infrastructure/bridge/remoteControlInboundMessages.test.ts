import { describe, expect, test } from 'bun:test'
import {
  extractRemoteControlInboundMessageFields,
  loadRemoteControlInboundContentResolver,
} from './remoteControlInboundMessages.js'

describe('remote control inbound message Infrastructure adapters', () => {
  test('extracts user content and UUID through the established bridge parser', () => {
    expect(
      extractRemoteControlInboundMessageFields({
        type: 'user',
        uuid: 'message-id',
        message: { content: 'hello' },
      }),
    ).toEqual({ content: 'hello', uuid: 'message-id' })
    expect(
      extractRemoteControlInboundMessageFields({ type: 'assistant' }),
    ).toBeUndefined()
  })

  test('loads the attachment resolver lazily and preserves no-attachment content', async () => {
    const resolveContent = await loadRemoteControlInboundContentResolver()
    const blocks = [{ type: 'text', text: 'hello' }]

    await expect(resolveContent({}, 'hello')).resolves.toBe('hello')
    await expect(resolveContent({}, blocks)).resolves.toBe(blocks)
  })

  test('owns parser, attachment, and queue adapters without feature or UI policy', async () => {
    const source = await Bun.file(
      new URL('./remoteControlInboundMessages.ts', import.meta.url),
    ).text()

    expect(source).toContain("from '../../bridge/inboundMessages.js'")
    expect(source).toContain("'../../bridge/inboundAttachments.js'")
    expect(source).toContain("from '../../utils/messageQueueManager.js'")
    expect(source).not.toContain('feature(')
    expect(source).not.toContain('webhookSanitizer')
    expect(source).not.toContain('react')
  })
})
