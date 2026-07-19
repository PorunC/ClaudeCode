import { describe, expect, test } from 'bun:test'
import {
  CANCEL_MESSAGE,
  extractTextContent,
  getAssistantMessageText,
  getContentText,
  getUserMessageText,
  INTERRUPT_MESSAGE,
  INTERRUPT_MESSAGE_FOR_TOOL_USE,
  isEmptyMessageText,
  NO_CONTENT_MESSAGE,
  NO_RESPONSE_REQUESTED,
  REJECT_MESSAGE,
  stripIdeContextTags,
  stripPromptXMLTags,
  SYNTHETIC_MESSAGES,
} from './messageText.js'

describe('conversation message text rules', () => {
  test('classifies only protocol-generated messages as synthetic', () => {
    expect(SYNTHETIC_MESSAGES).toEqual(
      new Set([
        INTERRUPT_MESSAGE,
        INTERRUPT_MESSAGE_FOR_TOOL_USE,
        CANCEL_MESSAGE,
        REJECT_MESSAGE,
        NO_RESPONSE_REQUESTED,
      ]),
    )
    expect(SYNTHETIC_MESSAGES.has('user-authored message')).toBe(false)
  })

  test('recognizes blank and no-content message text', () => {
    expect(isEmptyMessageText('')).toBe(true)
    expect(isEmptyMessageText('  \n')).toBe(true)
    expect(isEmptyMessageText(NO_CONTENT_MESSAGE)).toBe(true)
    expect(isEmptyMessageText(`  ${NO_CONTENT_MESSAGE}  `)).toBe(true)
  })

  test('removes internal analysis tags from display text', () => {
    expect(
      stripPromptXMLTags(
        '<commit_analysis>commit details</commit_analysis>\n' +
          '<context>context details</context>\n' +
          '<function_analysis>function details</function_analysis>\n' +
          '<pr_analysis>pull request details</pr_analysis>\n',
      ),
    ).toBe('')
    expect(isEmptyMessageText('<context>context details</context>')).toBe(true)
  })

  test('removes only IDE context from resubmitted text', async () => {
    const input =
      '<ide_opened_file path="one.ts">one</ide_opened_file>\n' +
      '<code>keep this</code>\n' +
      '<ide_selection>\nselected\n</ide_selection>\n' +
      'user text'

    expect(stripIdeContextTags(input)).toBe(
      '<code>keep this</code>\nuser text',
    )
    expect(stripIdeContextTags('<ide_selection>x</ide_selection>')).toBe('')

    const legacy = await import('../../utils/displayTags.js')
    expect(legacy.stripIdeContextTags).toBe(stripIdeContextTags)
  })

  test('preserves user-visible text and unsupported tags', () => {
    expect(stripPromptXMLTags('<context>hidden</context>\nvisible')).toBe(
      'visible',
    )
    expect(stripPromptXMLTags('<system>visible</system>')).toBe(
      '<system>visible</system>',
    )
    expect(isEmptyMessageText('visible')).toBe(false)
  })

  test('extracts only text blocks with the requested separator', () => {
    expect(
      extractTextContent(
        [
          { type: 'text', text: 'first' },
          { type: 'tool_use' },
          { type: 'text', text: 'second' },
        ],
        '\n',
      ),
    ).toBe('first\nsecond')
    expect(extractTextContent([{ type: 'image' }])).toBe('')
  })

  test('projects text from assistant, user, and raw message content', () => {
    expect(
      getAssistantMessageText({
        type: 'assistant',
        message: {
          content: [
            { type: 'text', text: 'first' },
            { type: 'tool_use' },
            { type: 'text', text: 'second' },
          ],
        },
      }),
    ).toBe('first\nsecond')
    expect(
      getAssistantMessageText({
        type: 'assistant',
        message: { content: 'legacy string content' },
      }),
    ).toBeNull()
    expect(getAssistantMessageText({ type: 'user' })).toBeNull()

    expect(
      getUserMessageText({
        type: 'user',
        message: { content: '  original user text  ' },
      }),
    ).toBe('  original user text  ')
    expect(
      getUserMessageText({
        type: 'user',
        message: {
          content: [
            { type: 'text', text: ' first ' },
            { type: 'image' },
            { type: 'text', text: 'second' },
          ],
        },
      }),
    ).toBe('first \nsecond')
    expect(getUserMessageText({ type: 'assistant' })).toBeNull()

    expect(getContentText('')).toBe('')
    expect(getContentText([{ type: 'image' }])).toBeNull()
  })

  test('keeps the legacy message facade exports identical', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.CANCEL_MESSAGE).toBe(CANCEL_MESSAGE)
    expect(legacy.extractTextContent).toBe(extractTextContent)
    expect(legacy.getAssistantMessageText).toBe(getAssistantMessageText)
    expect(legacy.getContentText).toBe(getContentText)
    expect(legacy.getUserMessageText).toBe(getUserMessageText)
    expect(legacy.INTERRUPT_MESSAGE).toBe(INTERRUPT_MESSAGE)
    expect(legacy.INTERRUPT_MESSAGE_FOR_TOOL_USE).toBe(
      INTERRUPT_MESSAGE_FOR_TOOL_USE,
    )
    expect(legacy.isEmptyMessageText).toBe(isEmptyMessageText)
    expect(legacy.NO_RESPONSE_REQUESTED).toBe(NO_RESPONSE_REQUESTED)
    expect(legacy.REJECT_MESSAGE).toBe(REJECT_MESSAGE)
    expect(legacy.stripPromptXMLTags).toBe(stripPromptXMLTags)
    expect(legacy.SYNTHETIC_MESSAGES).toBe(SYNTHETIC_MESSAGES)
  })
})
