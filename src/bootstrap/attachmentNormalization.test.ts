import { describe, expect, test } from 'bun:test'
import type { Attachment } from '../utils/attachments.js'
import { normalizeAttachmentForAPI } from './attachmentNormalization.js'
import { normalizeAttachmentForAPI as compatibilityNormalizer } from './apiMessageNormalization.js'

describe('attachment normalization composition', () => {
  test('projects directory listings with the established Bash transcript', () => {
    const result = normalizeAttachmentForAPI({
      type: 'directory',
      path: '/tmp/a b',
      content: 'one\ntwo\n',
      displayPath: 'a b',
    })

    expect(result.map(message => message.message.content)).toEqual([
      '<system-reminder>\n' +
        'Called the Bash tool with the following input: {"command":"ls \'/tmp/a b\'","description":"Lists files in /tmp/a b"}\n' +
        '</system-reminder>',
      '<system-reminder>\n' +
        'Result of calling the Bash tool:\n' +
        'one\n' +
        'two\n' +
        '</system-reminder>',
    ])
  })

  test('preserves image file projection without serializing image blocks', () => {
    const attachment = {
      type: 'file',
      filename: 'img.png',
      displayPath: 'img.png',
      content: {
        type: 'image',
        file: {
          base64: 'YWJj',
          type: 'image/png',
          originalSize: 3,
        },
      },
    } satisfies Attachment

    expect(
      normalizeAttachmentForAPI(attachment).map(
        message => message.message.content,
      ),
    ).toEqual([
      '<system-reminder>\n' +
        'Called the Read tool with the following input: {"file_path":"img.png"}\n' +
        '</system-reminder>',
      [
        {
          type: 'image',
          source: {
            type: 'base64',
            data: 'YWJj',
            media_type: 'image/png',
          },
        },
      ],
    ])
  })

  test('keeps the API pipeline and historical facade on the new owner', async () => {
    const legacy = await import('../utils/messages.js')

    expect(compatibilityNormalizer).toBe(normalizeAttachmentForAPI)
    expect(legacy.normalizeAttachmentForAPI).toBe(normalizeAttachmentForAPI)
  })
})
