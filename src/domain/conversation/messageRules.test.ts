import { describe, expect, test } from 'bun:test'
import {
  isCompactBoundaryMessage,
  isHookAttachmentMessage,
} from './messageRules.js'

describe('conversation message rules', () => {
  test('recognizes compact boundary system messages', () => {
    expect(
      isCompactBoundaryMessage({ type: 'system', subtype: 'compact_boundary' }),
    ).toBe(true)
    expect(isCompactBoundaryMessage({ type: 'system', subtype: 'api_error' })).toBe(
      false,
    )
    expect(isCompactBoundaryMessage({ type: 'user' })).toBe(false)
  })

  test('recognizes only established hook attachment variants', () => {
    expect(
      isHookAttachmentMessage({
        type: 'attachment',
        attachment: {
          type: 'hook_success',
          toolUseID: 'tool-1',
          hookEvent: 'PostToolUse',
        },
      }),
    ).toBe(true)
    expect(
      isHookAttachmentMessage({
        type: 'attachment',
        attachment: { type: 'diagnostics' },
      }),
    ).toBe(false)
    expect(isHookAttachmentMessage({ type: 'user' })).toBe(false)
  })
})
