import { describe, expect, test } from 'bun:test'
import {
  generateSessionName,
  type GenerateSessionNameDependencies,
} from './generateSessionName.js'

type Message = { text: string }

function createDependencies(
  overrides: Partial<GenerateSessionNameDependencies<Message>> = {},
): GenerateSessionNameDependencies<Message> {
  return {
    extractConversationText: messages => messages.map(m => m.text).join('\n'),
    requestName: async () => '{"name":"generated-name"}',
    parseName: text =>
      (JSON.parse(text) as { name?: string }).name ?? null,
    reportFailure: () => {},
    ...overrides,
  }
}

describe('generate session name application flow', () => {
  test('skips the query when the conversation has no visible text', async () => {
    const result = await generateSessionName(
      createDependencies({
        extractConversationText: () => '',
        requestName: async () => {
          throw new Error('empty input must not query')
        },
      }),
      [],
      new AbortController().signal,
    )

    expect(result).toBeNull()
  })

  test('forwards conversation text and cancellation to the query port', async () => {
    const signal = new AbortController().signal
    let request: { text: string; signal: AbortSignal } | undefined
    const result = await generateSessionName(
      createDependencies({
        requestName: async (text, receivedSignal) => {
          request = { text, signal: receivedSignal }
          return '{"name":"generated-name"}'
        },
      }),
      [{ text: 'conversation' }],
      signal,
    )

    expect(result).toBe('generated-name')
    expect(request).toEqual({ text: 'conversation', signal })
  })

  test('reports operational failures and preserves the null fallback', async () => {
    const failure = new Error('query failed')
    let reported: unknown
    const result = await generateSessionName(
      createDependencies({
        requestName: async () => {
          throw failure
        },
        reportFailure: error => {
          reported = error
        },
      }),
      [{ text: 'conversation' }],
      new AbortController().signal,
    )

    expect(result).toBeNull()
    expect(reported).toBe(failure)
  })

  test('keeps conversation extraction outside the operational failure handler', async () => {
    const failure = new Error('invalid message')
    let reported = false

    await expect(
      generateSessionName(
        createDependencies({
          extractConversationText: () => {
            throw failure
          },
          reportFailure: () => {
            reported = true
          },
        }),
        [],
        new AbortController().signal,
      ),
    ).rejects.toBe(failure)
    expect(reported).toBe(false)
  })
})
