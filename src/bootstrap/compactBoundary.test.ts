import { expect, test } from 'bun:test'
import {
  findLastCompactBoundaryIndex,
} from '../domain/conversation/compactBoundary.js'
import { isCompactBoundaryMessage } from '../domain/conversation/messageRules.js'
import type { Message } from '../types/message.js'
import { getMessagesAfterCompactBoundary } from './compactBoundary.js'

test('compact-boundary composition preserves legacy facade identities', async () => {
  const legacy = await import('../utils/messages.js')

  expect(legacy.findLastCompactBoundaryIndex).toBe(
    findLastCompactBoundaryIndex,
  )
  expect(legacy.getMessagesAfterCompactBoundary).toBe(
    getMessagesAfterCompactBoundary,
  )
  expect(legacy.isCompactBoundaryMessage).toBe(isCompactBoundaryMessage)
})

test('includeSnipped bypasses projection while retaining the final boundary', () => {
  const boundary = {
    type: 'system',
    subtype: 'compact_boundary',
    uuid: 'boundary',
  } as Message
  const after = { type: 'user', uuid: 'after' } as Message

  expect(
    getMessagesAfterCompactBoundary(
      [{ type: 'user', uuid: 'before' } as Message, boundary, after],
      { includeSnipped: true },
    ),
  ).toEqual([boundary, after])
})
