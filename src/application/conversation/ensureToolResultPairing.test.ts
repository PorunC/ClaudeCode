import { describe, expect, test } from 'bun:test'
import { NO_CONTENT_MESSAGE } from '../../domain/conversation/messageText.js'
import { SYNTHETIC_TOOL_RESULT_PLACEHOLDER } from '../../domain/conversation/toolResultPairing.js'
import type {
  AssistantMessage,
  UserMessage,
} from '../../types/message.js'
import {
  ensureToolResultPairing,
  type ToolResultPairingDependencies,
  type ToolResultPairingRepairMetadata,
} from './ensureToolResultPairing.js'

function assistant(
  id: string,
  content: Array<Record<string, unknown> & { type: string }>,
): AssistantMessage {
  return {
    type: 'assistant',
    uuid: `assistant-${id}`,
    message: { id, role: 'assistant', model: 'test', content },
  } as AssistantMessage
}

function user(
  id: string,
  content: string | Array<Record<string, unknown> & { type: string }>,
): UserMessage {
  return {
    type: 'user',
    uuid: `user-${id}`,
    message: { role: 'user', content },
  } as UserMessage
}

function createDependencies(
  events: string[],
  metadata: ToolResultPairingRepairMetadata[],
  overrides: Partial<ToolResultPairingDependencies> = {},
): ToolResultPairingDependencies {
  let created = 0
  return {
    createUserMessage: input => {
      events.push(`create:${String(input.content)}`)
      created++
      return {
        type: 'user',
        message: { role: 'user', content: input.content },
        isMeta: input.isMeta,
        uuid: `generated-${created}`,
        timestamp: `time-${created}`,
      } as UserMessage
    },
    isStrictToolResultPairing: () => {
      events.push('strict')
      return false
    },
    isSystemReminderSmooshingEnabled: () => {
      events.push('gate')
      return false
    },
    smooshSystemReminderSiblings: messages => {
      events.push('smoosh')
      return messages
    },
    recordRepair: value => {
      events.push('record')
      metadata.push(value)
    },
    reportRepair: error => events.push(`report:${error.message}`),
    ...overrides,
  }
}

describe('tool result pairing application flow', () => {
  test('preserves valid messages without reading runtime dependencies', () => {
    const events: string[] = []
    const metadata: ToolResultPairingRepairMetadata[] = []
    const messages = [
      assistant('m1', [
        { type: 'tool_use', id: 'use-a', name: 'Bash', input: {} },
      ]),
      user('1', [
        { type: 'tool_result', tool_use_id: 'use-a', content: 'ok' },
      ]),
    ]

    const result = ensureToolResultPairing(
      createDependencies(events, metadata),
      messages,
    )

    expect(result).not.toBe(messages)
    expect(result).toEqual(messages)
    expect(result[0]).toBe(messages[0])
    expect(result[1]).toBe(messages[1])
    expect(events).toEqual([])
    expect(metadata).toEqual([])
  })

  test('inserts the established synthetic result before strict and reporting effects', () => {
    const events: string[] = []
    const metadata: ToolResultPairingRepairMetadata[] = []
    const source = assistant('m2', [
      { type: 'tool_use', id: 'use-b', name: 'Bash', input: {} },
    ])

    const result = ensureToolResultPairing(
      createDependencies(events, metadata),
      [source],
    )

    expect(result).toEqual([
      source,
      {
        type: 'user',
        message: {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'use-b',
              content: SYNTHETIC_TOOL_RESULT_PLACEHOLDER,
              is_error: true,
            },
          ],
        },
        isMeta: true,
        uuid: 'generated-1',
        timestamp: 'time-1',
      },
    ])
    expect(events[0]).toStartWith('create:')
    expect(events.slice(1, 3)).toEqual(['strict', 'record'])
    expect(events[3]).toStartWith(
      'report:ensureToolResultPairing: repaired missing tool_result blocks',
    )
    expect(metadata).toEqual([
      {
        messageCount: 1,
        repairedMessageCount: 2,
        messageTypes: '[0] assistant(id=m2, tool_uses=[use-b])',
      },
    ])
  })

  test('strips a leading orphan and preserves the resume placeholder', () => {
    const events: string[] = []
    const metadata: ToolResultPairingRepairMetadata[] = []
    const following = assistant('m3', [{ type: 'text', text: 'next' }])

    const result = ensureToolResultPairing(
      createDependencies(events, metadata),
      [
        user('2', [
          { type: 'tool_result', tool_use_id: 'lost', content: 'bad' },
        ]),
        following,
      ],
    )

    expect(result).toEqual([
      {
        type: 'user',
        uuid: 'user-2',
        message: {
          role: 'user',
          content: [
            {
              type: 'text',
              text: '[Orphaned tool result removed due to conversation resume]',
            },
          ],
        },
      },
      following,
    ])
    expect(events.slice(0, 2)).toEqual(['strict', 'record'])
  })

  test('deduplicates cross-message uses and strips unmatched server uses', () => {
    for (const [messages, expectedContent] of [
      [
        [
          assistant('m4', [
            { type: 'tool_use', id: 'duplicate', name: 'Bash', input: {} },
          ]),
          user('3', [
            {
              type: 'tool_result',
              tool_use_id: 'duplicate',
              content: 'ok',
            },
          ]),
          assistant('m5', [
            { type: 'tool_use', id: 'duplicate', name: 'Read', input: {} },
          ]),
        ],
        [{ type: 'text', text: '[Tool use interrupted]', citations: [] }],
      ],
      [
        [
          assistant('m6', [
            { type: 'server_tool_use', id: 'server-a', name: 'advisor' },
          ]),
        ],
        [{ type: 'text', text: '[Tool use interrupted]', citations: [] }],
      ],
    ] as const) {
      const events: string[] = []
      const metadata: ToolResultPairingRepairMetadata[] = []
      const result = ensureToolResultPairing(
        createDependencies(events, metadata),
        [...messages],
      )

      expect(
        (result.at(-1) as AssistantMessage).message?.content,
      ).toEqual(expectedContent)
      expect(events.slice(0, 2)).toEqual(['strict', 'record'])
    }
  })

  test('reads the smooshing gate only for a nonempty patched user message', () => {
    const events: string[] = []
    const metadata: ToolResultPairingRepairMetadata[] = []
    const messages = [
      assistant('m7', [
        { type: 'tool_use', id: 'use-c', name: 'Bash', input: {} },
      ]),
      user('4', [
        { type: 'text', text: '<system-reminder>context</system-reminder>' },
      ]),
    ]

    const result = ensureToolResultPairing(
      createDependencies(events, metadata, {
        isSystemReminderSmooshingEnabled: () => {
          events.push('gate')
          return true
        },
        smooshSystemReminderSiblings: patched => {
          events.push('smoosh')
          return patched.map(message => ({ ...message, smooshed: true }))
        },
      }),
      messages,
    )

    expect(result[1]?.smooshed).toBe(true)
    expect(events.slice(0, 4)).toEqual(['gate', 'smoosh', 'strict', 'record'])
  })

  test('uses a generated no-content user message without reading the gate', () => {
    const events: string[] = []
    const metadata: ToolResultPairingRepairMetadata[] = []
    const source = assistant('m8', [{ type: 'text', text: 'answer' }])

    const result = ensureToolResultPairing(
      createDependencies(events, metadata),
      [
        source,
        user('5', [
          { type: 'tool_result', tool_use_id: 'orphan', content: 'bad' },
        ]),
      ],
    )

    expect(result[1]?.message?.content).toBe(NO_CONTENT_MESSAGE)
    expect(events[0]).toBe(`create:${NO_CONTENT_MESSAGE}`)
    expect(events).not.toContain('gate')
  })

  test('strict mode throws after repair construction and before reporting', () => {
    const events: string[] = []
    const metadata: ToolResultPairingRepairMetadata[] = []
    const messages = [
      assistant('m9', [
        { type: 'tool_use', id: 'use-d', name: 'Bash', input: {} },
      ]),
    ]

    expect(() =>
      ensureToolResultPairing(
        createDependencies(events, metadata, {
          isStrictToolResultPairing: () => {
            events.push('strict')
            return true
          },
        }),
        messages,
      ),
    ).toThrow(
      'ensureToolResultPairing: tool_use/tool_result pairing mismatch detected (strict mode). ' +
        'Refusing to repair — would inject synthetic placeholders into model context. ' +
        'Message structure: [0] assistant(id=m9, tool_uses=[use-d]). See inc-4977.',
    )
    expect(events[0]).toStartWith('create:')
    expect(events[1]).toBe('strict')
    expect(events).not.toContain('record')
    expect(metadata).toEqual([])
  })

  test('preserves legacy repair behavior for malformed missing IDs', () => {
    const events: string[] = []
    const metadata: ToolResultPairingRepairMetadata[] = []
    const malformed = assistant('m10', [
      { type: 'tool_use', name: 'Bash', input: {} },
    ])

    const result = ensureToolResultPairing(
      createDependencies(events, metadata),
      [malformed],
    )

    expect(result[1]?.message?.content).toEqual([
      {
        type: 'tool_result',
        tool_use_id: undefined,
        content: SYNTHETIC_TOOL_RESULT_PLACEHOLDER,
        is_error: true,
      },
    ])
    expect(events[0]).toStartWith('create:')
  })
})
