import { describe, expect, test } from 'bun:test'
import type { Entry } from '../../types/logs.js'
import type { Message } from '../../types/message.js'
import {
  isChainParticipant,
  isTranscriptMessage,
} from './transcriptPolicy.js'

describe('session transcript policy', () => {
  test.each(['user', 'assistant', 'attachment', 'system'] as const)(
    'classifies %s entries as transcript messages',
    type => {
      expect(isTranscriptMessage({ type } as Entry)).toBe(true)
    },
  )

  test.each(['custom-title', 'summary', 'worktree-state'] as const)(
    'excludes %s metadata entries from the transcript',
    type => {
      expect(isTranscriptMessage({ type } as Entry)).toBe(false)
    },
  )

  test('keeps progress outside the parentUuid chain', () => {
    expect(isChainParticipant({ type: 'progress' } as Message)).toBe(false)
    expect(isChainParticipant({ type: 'user' } as Message)).toBe(true)
    expect(isChainParticipant({ type: 'assistant' } as Message)).toBe(true)
  })
})
