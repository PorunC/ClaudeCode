import { describe, expect, test } from 'bun:test'
import {
  CANCEL_MESSAGE,
  INTERRUPT_MESSAGE,
  INTERRUPT_MESSAGE_FOR_TOOL_USE,
  isEmptyMessageText,
  NO_CONTENT_MESSAGE,
  NO_RESPONSE_REQUESTED,
  REJECT_MESSAGE,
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

  test('preserves user-visible text and unsupported tags', () => {
    expect(stripPromptXMLTags('<context>hidden</context>\nvisible')).toBe(
      'visible',
    )
    expect(stripPromptXMLTags('<system>visible</system>')).toBe(
      '<system>visible</system>',
    )
    expect(isEmptyMessageText('visible')).toBe(false)
  })
})
