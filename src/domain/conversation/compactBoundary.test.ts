import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  findLastCompactBoundaryIndex,
  sliceMessagesAfterCompactBoundary,
} from './compactBoundary.js'

function message(value: unknown): Message {
  return value as Message
}

describe('compact-boundary conversation rules', () => {
  test('finds only the final compact boundary', () => {
    const messages = [
      message({ type: 'user', uuid: 'before' }),
      message({
        type: 'system',
        subtype: 'compact_boundary',
        uuid: 'boundary-1',
      }),
      message({ type: 'assistant', uuid: 'middle' }),
      message({
        type: 'system',
        subtype: 'compact_boundary',
        uuid: 'boundary-2',
      }),
      message({ type: 'user', uuid: 'after' }),
    ]

    expect(findLastCompactBoundaryIndex(messages)).toBe(3)
  })

  test('preserves array identity when no compact boundary exists', () => {
    const messages = [message({ type: 'user', uuid: 'only-message' })]

    expect(findLastCompactBoundaryIndex(messages)).toBe(-1)
    expect(sliceMessagesAfterCompactBoundary(messages)).toBe(messages)
  })

  test('includes the final boundary in a newly sliced view', () => {
    const boundary = message({
      type: 'system',
      subtype: 'compact_boundary',
      uuid: 'boundary',
    })
    const after = message({ type: 'assistant', uuid: 'after' })
    const messages = [message({ type: 'user', uuid: 'before' }), boundary, after]
    const sliced = sliceMessagesAfterCompactBoundary(messages)

    expect(sliced).toEqual([boundary, after])
    expect(sliced).not.toBe(messages)
  })
})
