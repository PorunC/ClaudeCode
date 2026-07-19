import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  INTERRUPT_MESSAGE_FOR_TOOL_USE,
  NO_CONTENT_MESSAGE,
  SYNTHETIC_MESSAGES,
} from './messageText.js'
import {
  hasToolResultContent,
  isCompactBoundaryMessage,
  isHumanTurn,
  isHookAttachmentMessage,
  isNotEmptyMessage,
  isSyntheticMessage,
  isSystemLocalCommandMessage,
  isThinkingMessage,
  isToolResultBlock,
  isToolReferenceBlock,
  isToolUseRequestMessage,
  isToolUseResultMessage,
} from './messageRules.js'

function asMessage(value: unknown): Message {
  return value as Message
}

describe('conversation message rules', () => {
  test('recognizes tool-result blocks anywhere in structured content', () => {
    expect(
      isToolResultBlock({
        type: 'tool_result',
        tool_use_id: 'tool-1',
        is_error: true,
      }),
    ).toBeTrue()
    expect(isToolResultBlock({ type: 'tool_result' })).toBeFalse()
    expect(isToolResultBlock(null)).toBeFalse()
    expect(
      hasToolResultContent([
        { type: 'text', text: 'before' },
        { type: 'tool_result', tool_use_id: 'tool-1' },
      ]),
    ).toBeTrue()
    expect(hasToolResultContent('plain text')).toBeFalse()
  })

  test('recognizes compact boundary system messages', () => {
    expect(
      isCompactBoundaryMessage({ type: 'system', subtype: 'compact_boundary' }),
    ).toBe(true)
    expect(isCompactBoundaryMessage({ type: 'system', subtype: 'api_error' })).toBe(
      false,
    )
    expect(isCompactBoundaryMessage({ type: 'user' })).toBe(false)
  })

  test('recognizes only local-command system messages', () => {
    expect(
      isSystemLocalCommandMessage({
        type: 'system',
        subtype: 'local_command',
      } as Message),
    ).toBe(true)
    expect(
      isSystemLocalCommandMessage({
        type: 'system',
        subtype: 'compact_boundary',
      } as Message),
    ).toBe(false)
    expect(isSystemLocalCommandMessage({ type: 'user' } as Message)).toBe(
      false,
    )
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

  test('distinguishes human and protocol-generated user turns', () => {
    expect(
      isHumanTurn(asMessage({ type: 'user', message: { content: 'hello' } })),
    ).toBe(true)
    expect(
      isHumanTurn(
        asMessage({ type: 'user', isMeta: true, message: { content: 'meta' } }),
      ),
    ).toBe(false)
    expect(
      isHumanTurn(
        asMessage({
          type: 'user',
          message: { content: [] },
          toolUseResult: {},
        }),
      ),
    ).toBe(false)
  })

  test('recognizes established synthetic messages only', () => {
    const syntheticText = [...SYNTHETIC_MESSAGES][0]!
    expect(
      isSyntheticMessage(
        asMessage({
          type: 'user',
          message: { content: [{ type: 'text', text: syntheticText }] },
        }),
      ),
    ).toBe(true)
    expect(
      isSyntheticMessage(
        asMessage({
          type: 'user',
          message: { content: [{ type: 'text', text: 'visible' }] },
        }),
      ),
    ).toBe(false)
    expect(
      isSyntheticMessage(
        asMessage({ type: 'system', subtype: 'informational' }),
      ),
    ).toBe(false)
  })

  test('preserves empty-message filtering rules', () => {
    expect(
      isNotEmptyMessage(
        asMessage({ type: 'user', message: { content: '  ' } }),
      ),
    ).toBe(false)
    expect(
      isNotEmptyMessage(
        asMessage({
          type: 'user',
          message: { content: [{ type: 'text', text: NO_CONTENT_MESSAGE }] },
        }),
      ),
    ).toBe(false)
    expect(
      isNotEmptyMessage(
        asMessage({
          type: 'user',
          message: {
            content: [
              { type: 'text', text: INTERRUPT_MESSAGE_FOR_TOOL_USE },
            ],
          },
        }),
      ),
    ).toBe(false)
    expect(
      isNotEmptyMessage(
        asMessage({
          type: 'assistant',
          message: { content: [{ type: 'tool_use', id: 'tool-1' }] },
        }),
      ),
    ).toBe(true)
    expect(
      isNotEmptyMessage(asMessage({ type: 'progress', data: {} })),
    ).toBe(true)
  })

  test('classifies tool request and result messages', () => {
    expect(
      isToolUseRequestMessage(
        asMessage({
          type: 'assistant',
          message: {
            content: [
              { type: 'text', text: 'working' },
              { type: 'tool_use', id: 'tool-1', name: 'Read' },
            ],
          },
        }),
      ),
    ).toBe(true)
    expect(
      isToolUseRequestMessage(
        asMessage({
          type: 'assistant',
          message: { content: [{ type: 'text', text: 'done' }] },
        }),
      ),
    ).toBe(false)
    expect(
      isToolUseResultMessage(
        asMessage({
          type: 'user',
          message: {
            content: [{ type: 'tool_result', tool_use_id: 'tool-1' }],
          },
        }),
      ),
    ).toBe(true)
    expect(
      isToolUseResultMessage(
        asMessage({
          type: 'user',
          message: { content: 'legacy result' },
          toolUseResult: { ok: true },
        }),
      ),
    ).toBe(true)
  })

  test('recognizes beta tool-reference blocks by protocol shape', () => {
    expect(
      isToolReferenceBlock({
        type: 'tool_reference',
        tool_name: 'mcp__server__tool',
      }),
    ).toBe(true)
    expect(isToolReferenceBlock({ type: 'tool_result' })).toBe(false)
    expect(isToolReferenceBlock(null)).toBe(false)
  })

  test('recognizes thinking-only assistant messages', () => {
    expect(
      isThinkingMessage(
        asMessage({
          type: 'assistant',
          message: {
            content: [
              { type: 'thinking' },
              { type: 'redacted_thinking' },
            ],
          },
        }),
      ),
    ).toBe(true)
    expect(
      isThinkingMessage(
        asMessage({
          type: 'assistant',
          message: {
            content: [
              { type: 'thinking' },
              { type: 'text', text: 'answer' },
            ],
          },
        }),
      ),
    ).toBe(false)
    expect(
      isThinkingMessage(asMessage({ type: 'user', message: { content: [] } })),
    ).toBe(false)
  })

  test('preserves both legacy facade identities', async () => {
    const legacyMessages = await import('../../utils/messages.js')
    const legacyPredicates = await import('../../utils/messagePredicates.js')
    const legacyToolSearch = await import('../../utils/toolSearch.js')

    expect(legacyMessages.isCompactBoundaryMessage).toBe(
      isCompactBoundaryMessage,
    )
    expect(legacyMessages.isNotEmptyMessage).toBe(isNotEmptyMessage)
    expect(legacyMessages.isSyntheticMessage).toBe(isSyntheticMessage)
    expect(legacyMessages.isSystemLocalCommandMessage).toBe(
      isSystemLocalCommandMessage,
    )
    expect(legacyMessages.isThinkingMessage).toBe(isThinkingMessage)
    expect(legacyMessages.isToolUseRequestMessage).toBe(
      isToolUseRequestMessage,
    )
    expect(legacyMessages.isToolUseResultMessage).toBe(isToolUseResultMessage)
    expect(legacyPredicates.isHumanTurn).toBe(isHumanTurn)
    expect(legacyToolSearch.isToolReferenceBlock).toBe(isToolReferenceBlock)
  })
})
