import { describe, expect, test } from 'bun:test'
import {
  projectGitContext,
  projectSystemContext,
  projectUserContext,
  shouldLoadClaudeMemory,
} from './conversationContext.js'

describe('conversation context domain policy', () => {
  test('projects the established git snapshot text', () => {
    expect(
      projectGitContext({
        branch: 'feature/context',
        mainBranch: 'main',
        status: '',
        log: 'abc123 latest commit',
        userName: '',
      }),
    ).toEqual({
      content: [
        'This is the git status at the start of the conversation. Note that this status is a snapshot in time, and will not update during the conversation.',
        'Current branch: feature/context',
        'Main branch (you will usually use this for PRs): main',
        'Status:\n(clean)',
        'Recent commits:\nabc123 latest commit',
      ].join('\n\n'),
      statusWasTruncated: false,
    })
  })

  test('truncates only status text longer than two thousand characters', () => {
    const atLimit = projectGitContext({
      branch: 'main',
      mainBranch: 'main',
      status: 'a'.repeat(2000),
      log: '',
      userName: 'Claude',
    })
    const overLimit = projectGitContext({
      branch: 'main',
      mainBranch: 'main',
      status: 'b'.repeat(2001),
      log: '',
      userName: 'Claude',
    })

    expect(atLimit.statusWasTruncated).toBe(false)
    expect(atLimit.content).toContain('Git user: Claude')
    expect(overLimit.statusWasTruncated).toBe(true)
    expect(overLimit.content).toContain(
      `${'b'.repeat(2000)}\n... (truncated because it exceeds 2k characters. If you need more information, run "git status" using BashTool)`,
    )
    expect(overLimit.content).not.toContain('b'.repeat(2001))
  })

  test('preserves Claude memory loading policy', () => {
    expect(
      shouldLoadClaudeMemory({
        disabledByEnvironment: true,
        bareMode: false,
        hasAdditionalDirectories: true,
      }),
    ).toBe(false)
    expect(
      shouldLoadClaudeMemory({
        disabledByEnvironment: false,
        bareMode: true,
        hasAdditionalDirectories: false,
      }),
    ).toBe(false)
    expect(
      shouldLoadClaudeMemory({
        disabledByEnvironment: false,
        bareMode: true,
        hasAdditionalDirectories: true,
      }),
    ).toBe(true)
    expect(
      shouldLoadClaudeMemory({
        disabledByEnvironment: false,
        bareMode: false,
        hasAdditionalDirectories: false,
      }),
    ).toBe(true)
  })

  test('projects system and user context without side effects', () => {
    expect(
      projectSystemContext({
        gitStatus: 'git snapshot',
        cacheBreakerEnabled: true,
        injection: 'refresh',
      }),
    ).toEqual({
      gitStatus: 'git snapshot',
      cacheBreaker: '[CACHE_BREAKER: refresh]',
    })
    expect(
      projectSystemContext({
        gitStatus: null,
        cacheBreakerEnabled: false,
        injection: 'ignored',
      }),
    ).toEqual({})
    expect(
      projectUserContext({
        claudeMd: 'project guidance',
        currentDate: '2026-07-19',
      }),
    ).toEqual({
      claudeMd: 'project guidance',
      currentDate: "Today's date is 2026-07-19.",
    })
  })
})
