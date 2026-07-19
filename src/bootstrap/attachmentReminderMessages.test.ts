import { describe, expect, test } from 'bun:test'
import { getAttachmentReminderMessages } from './attachmentReminderMessages.js'

function contentOf(
  message: ReturnType<typeof getAttachmentReminderMessages>[number],
): unknown {
  return message.message.content
}

describe('attachment reminder message composition', () => {
  test('wraps Domain content in model-only user messages', () => {
    const messages = getAttachmentReminderMessages({
      type: 'token_usage',
      used: 10,
      total: 20,
      remaining: 10,
    })

    expect(messages).toHaveLength(1)
    expect(messages[0]!.type).toBe('user')
    expect(messages[0]!.isMeta).toBe(true)
    expect(contentOf(messages[0]!)).toBe(
      '<system-reminder>\nToken usage: 10/20; 10 remaining\n</system-reminder>',
    )
  })

  test('binds production Tool names and pure formatters', () => {
    const messages = getAttachmentReminderMessages({
      type: 'pdf_reference',
      filename: 'manual.pdf',
      pageCount: 30,
      fileSize: 1536,
    })
    const content = contentOf(messages[0]!)

    expect(content).toContain('manual.pdf (30 pages, 1.5KB)')
    expect(content).toContain('use the Read tool with the pages parameter')
  })

  test('does not construct messages for silent attachment rules', () => {
    expect(
      getAttachmentReminderMessages({ type: 'dynamic_skill' }),
    ).toEqual([])
  })
})
