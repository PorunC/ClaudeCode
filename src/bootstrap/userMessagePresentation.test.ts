import { describe, expect, test } from 'bun:test'
import {
  shouldShowUserMessage,
  textForResubmit,
} from './userMessagePresentation.js'

describe('user message presentation composition', () => {
  test('binds the resubmit rule without changing its output', () => {
    expect(
      textForResubmit({
        type: 'user',
        message: { content: '<bash-input>pwd</bash-input>' },
      }),
    ).toEqual({ text: 'pwd', mode: 'bash' })
  })

  test('preserves gate-independent visibility behavior', () => {
    expect(
      shouldShowUserMessage({ type: 'assistant' }, false),
    ).toBe(true)
    expect(
      shouldShowUserMessage(
        {
          type: 'user',
          message: { content: '' },
          isMeta: true,
          origin: { kind: 'coordinator' },
        },
        true,
      ),
    ).toBe(false)
    expect(
      shouldShowUserMessage(
        {
          type: 'user',
          message: { content: '' },
          isVisibleInTranscriptOnly: true,
        },
        false,
      ),
    ).toBe(false)
  })

  test('preserves both compatibility facade identities', async () => {
    const legacy = await import('../utils/messages.js')

    expect(legacy.textForResubmit).toBe(textForResubmit)
    expect(legacy.shouldShowUserMessage).toBe(shouldShowUserMessage)
  })
})
