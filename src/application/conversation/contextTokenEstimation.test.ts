import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import { estimateContextTokens } from './contextTokenEstimation.js'

function asMessage(value: unknown): Message {
  return value as Message
}

function assistant(
  id: string,
  usage?: { input_tokens: number; output_tokens: number },
): Message {
  return asMessage({
    type: 'assistant',
    uuid: id,
    message: {
      id,
      model: 'claude-test',
      content: [{ type: 'text', text: id }],
      ...(usage ? { usage } : {}),
    },
  })
}

function user(id: string): Message {
  return asMessage({ type: 'user', uuid: id, message: { content: id } })
}

describe('context token estimation application flow', () => {
  test('estimates the whole history when no API usage exists', () => {
    const messages = [user('first'), assistant('answer'), user('last')]
    const slices: readonly Message[][] = []

    expect(
      estimateContextTokens(messages, input => {
        slices.push(input)
        return 12
      }),
    ).toBe(12)
    expect(slices).toEqual([messages])
  })

  test('adds only messages after the latest ordinary response', () => {
    const response = assistant('response', {
      input_tokens: 100,
      output_tokens: 20,
    })
    const result = user('result')

    expect(
      estimateContextTokens([user('prompt'), response, result], messages => {
        expect(messages).toEqual([result])
        return 7
      }),
    ).toBe(127)
  })

  test('anchors at the first same-ID split across interleaved tool results', () => {
    const firstSplit = assistant('shared')
    const firstResult = user('result-1')
    const lastSplit = assistant('shared', {
      input_tokens: 50,
      output_tokens: 10,
    })
    const lastResult = user('result-2')
    const estimated = [firstResult, lastSplit, lastResult]

    expect(
      estimateContextTokens(
        [firstSplit, firstResult, lastSplit, lastResult],
        messages => {
          expect(messages).toEqual(estimated)
          return 9
        },
      ),
    ).toBe(69)
  })

  test('does not cross a different assistant response while finding splits', () => {
    const olderSameId = assistant('shared')
    const boundary = assistant('other')
    const latest = assistant('shared', {
      input_tokens: 20,
      output_tokens: 5,
    })
    const result = user('result')

    expect(
      estimateContextTokens(
        [olderSameId, boundary, latest, result],
        messages => {
          expect(messages).toEqual([result])
          return 3
        },
      ),
    ).toBe(28)
  })
})
