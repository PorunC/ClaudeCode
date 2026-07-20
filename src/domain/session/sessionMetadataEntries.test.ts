import { describe, expect, test } from 'bun:test'
import type { UUID } from 'crypto'
import { projectSessionMetadataEntries } from './sessionMetadataEntries.js'

const sessionId = 'session-1' as UUID

describe('session metadata entry projection', () => {
  test('preserves the established append order and field shapes', () => {
    expect(
      projectSessionMetadataEntries(sessionId, {
        lastPrompt: 'latest prompt',
        customTitle: 'Session title',
        tag: 'review',
        agentName: 'worker',
        agentColor: 'blue',
        agentSetting: 'reviewer',
        mode: 'coordinator',
        worktreeSession: null,
        prNumber: 42,
        prUrl: 'https://example.test/pull/42',
        prRepository: 'owner/repository',
      }),
    ).toEqual([
      { type: 'last-prompt', lastPrompt: 'latest prompt', sessionId },
      { type: 'custom-title', customTitle: 'Session title', sessionId },
      { type: 'tag', tag: 'review', sessionId },
      { type: 'agent-name', agentName: 'worker', sessionId },
      { type: 'agent-color', agentColor: 'blue', sessionId },
      { type: 'agent-setting', agentSetting: 'reviewer', sessionId },
      { type: 'mode', mode: 'coordinator', sessionId },
      { type: 'worktree-state', worktreeSession: null, sessionId },
      {
        type: 'pr-link',
        sessionId,
        prNumber: 42,
        prUrl: 'https://example.test/pull/42',
        prRepository: 'owner/repository',
      },
    ])
  })

  test('omits unset and empty metadata', () => {
    expect(
      projectSessionMetadataEntries(sessionId, {
        lastPrompt: '',
        customTitle: '',
        tag: '',
        agentName: '',
        agentColor: '',
        agentSetting: '',
      }),
    ).toEqual([])
  })

  test('distinguishes an exited worktree from untouched state', () => {
    expect(
      projectSessionMetadataEntries(sessionId, { worktreeSession: null }),
    ).toEqual([
      { type: 'worktree-state', worktreeSession: null, sessionId },
    ])
    expect(projectSessionMetadataEntries(sessionId, {})).toEqual([])
  })

  test.each([
    { prNumber: 42, prUrl: 'https://example.test/pull/42' },
    { prNumber: 42, prRepository: 'owner/repository' },
    {
      prUrl: 'https://example.test/pull/42',
      prRepository: 'owner/repository',
    },
  ])('omits incomplete PR metadata %#', metadata => {
    expect(projectSessionMetadataEntries(sessionId, metadata)).toEqual([])
  })
})
