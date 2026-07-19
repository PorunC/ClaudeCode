import { describe, expect, test } from 'bun:test'
import {
  shouldShowUserMessage,
  textForResubmit,
  type UserMessageVisibilityPolicy,
} from './userMessageRules.js'

function visibilityPolicy(enabled: boolean): {
  policy: UserMessageVisibilityPolicy
  calls: string[]
} {
  const calls: string[] = []
  return {
    calls,
    policy: {
      shouldShowChannelMessages() {
        calls.push('channel-gate')
        return enabled
      },
    },
  }
}

describe('user message presentation rules', () => {
  test('recovers bash and slash-command inputs', () => {
    expect(
      textForResubmit({
        type: 'user',
        message: { content: '<bash-input>ls -la</bash-input>' },
      }),
    ).toEqual({ text: 'ls -la', mode: 'bash' })

    expect(
      textForResubmit({
        type: 'user',
        message: {
          content:
            '<command-name>/review</command-name>' +
            '<command-args>--base main</command-args>',
        },
      }),
    ).toEqual({ text: '/review --base main', mode: 'prompt' })

    expect(
      textForResubmit({
        type: 'user',
        message: { content: '<command-name>/clear</command-name>' },
      }),
    ).toEqual({ text: '/clear ', mode: 'prompt' })
  })

  test('strips IDE context while retaining user-authored XML-like text', () => {
    expect(
      textForResubmit({
        type: 'user',
        message: {
          content:
            '<ide_opened_file>file.ts</ide_opened_file>\n' +
            '<code>value</code>\n' +
            'fix this',
        },
      }),
    ).toEqual({ text: '<code>value</code>\nfix this', mode: 'prompt' })
  })

  test('returns null when no user text can be recovered', () => {
    expect(textForResubmit({ type: 'assistant', message: {} })).toBeNull()
    expect(
      textForResubmit({
        type: 'user',
        message: { content: [{ type: 'image' }] },
      }),
    ).toBeNull()
  })

  test('bypasses channel policy for non-user and ordinary user messages', () => {
    const { policy, calls } = visibilityPolicy(true)

    expect(shouldShowUserMessage({ type: 'assistant' }, false, policy)).toBe(
      true,
    )
    expect(shouldShowUserMessage({ type: 'user' }, false, policy)).toBe(true)
    expect(calls).toEqual([])
  })

  test('shows only enabled channel messages among meta user messages', () => {
    const enabled = visibilityPolicy(true)
    const disabled = visibilityPolicy(false)

    expect(
      shouldShowUserMessage(
        { type: 'user', isMeta: true, origin: { kind: 'channel' } },
        false,
        enabled.policy,
      ),
    ).toBe(true)
    expect(
      shouldShowUserMessage(
        { type: 'user', isMeta: true, origin: { kind: 'channel' } },
        false,
        disabled.policy,
      ),
    ).toBe(false)
    expect(
      shouldShowUserMessage(
        { type: 'user', isMeta: true, origin: { kind: 'coordinator' } },
        false,
        enabled.policy,
      ),
    ).toBe(false)
    expect(enabled.calls).toEqual(['channel-gate', 'channel-gate'])
    expect(disabled.calls).toEqual(['channel-gate'])
  })

  test('shows transcript-only input only in transcript mode', () => {
    const { policy, calls } = visibilityPolicy(false)
    const message = { type: 'user', isVisibleInTranscriptOnly: true }

    expect(shouldShowUserMessage(message, false, policy)).toBe(false)
    expect(shouldShowUserMessage(message, true, policy)).toBe(true)
    expect(calls).toEqual([])
  })
})
