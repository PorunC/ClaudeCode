import { describe, expect, test } from 'bun:test'
import {
  mergeRestoredSessionMetadata,
  type SessionMetadataState,
} from './sessionMetadataState.js'

describe('session metadata state', () => {
  test('merges resumed values without overwriting a startup title', () => {
    const current: SessionMetadataState = {
      lastPrompt: 'current prompt',
      customTitle: 'startup title',
      tag: 'old-tag',
      agentName: 'old-agent',
      worktreeSession: {
        originalCwd: '/original',
        worktreePath: '/worktree',
        worktreeName: 'worktree',
        sessionId: 'session-1',
      },
      prNumber: 1,
    }

    const result = mergeRestoredSessionMetadata(current, {
      customTitle: 'resumed title',
      tag: '',
      agentName: 'resumed-agent',
      agentColor: 'blue',
      agentSetting: 'reviewer',
      mode: 'coordinator',
      worktreeSession: null,
      prNumber: 0,
      prUrl: 'https://example.test/pull/0',
      prRepository: 'owner/repository',
    })

    expect(result).toEqual({
      lastPrompt: 'current prompt',
      customTitle: 'startup title',
      tag: undefined,
      agentName: 'resumed-agent',
      agentColor: 'blue',
      agentSetting: 'reviewer',
      mode: 'coordinator',
      worktreeSession: null,
      prNumber: 0,
      prUrl: 'https://example.test/pull/0',
      prRepository: 'owner/repository',
    })
    expect(current.customTitle).toBe('startup title')
    expect(current.tag).toBe('old-tag')
    expect(result).not.toBe(current)
  })

  test('ignores absent and non-tag empty restored values', () => {
    const current: SessionMetadataState = {
      customTitle: 'title',
      tag: 'tag',
      agentName: 'agent',
      agentColor: 'red',
      agentSetting: 'builder',
      mode: 'normal',
      worktreeSession: {
        originalCwd: '/original',
        worktreePath: '/worktree',
        worktreeName: 'worktree',
        sessionId: 'session-1',
      },
      prUrl: 'https://example.test/pull/1',
      prRepository: 'owner/repository',
    }

    expect(
      mergeRestoredSessionMetadata(current, {
        customTitle: '',
        agentName: '',
        agentColor: '',
        agentSetting: '',
        prUrl: '',
        prRepository: '',
      }),
    ).toEqual(current)
  })

  test('restores a title when no startup title exists', () => {
    expect(
      mergeRestoredSessionMetadata({}, { customTitle: 'resumed title' }),
    ).toEqual({ customTitle: 'resumed title' })
  })
})
