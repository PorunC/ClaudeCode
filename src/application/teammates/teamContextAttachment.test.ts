import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import { getTeamContextAttachment } from './teamContextAttachment.js'

function dependencies(
  overrides: Partial<{
    getTeamName: () => string | null | undefined
    getAgentId: () => string | null | undefined
    getAgentName: () => string | null | undefined
    getConfigDir: () => string
  }> = {},
) {
  return {
    getTeamName: () => 'platform',
    getAgentId: () => 'agent-1',
    getAgentName: () => 'reviewer',
    getConfigDir: () => '/home/.claude',
    ...overrides,
  }
}

describe('team context attachment application flow', () => {
  test('returns team paths only for a teammate before the first assistant turn', () => {
    expect(getTeamContextAttachment([], dependencies())).toEqual([
      {
        type: 'team_context',
        agentId: 'agent-1',
        agentName: 'reviewer',
        teamName: 'platform',
        teamConfigPath: '/home/.claude/teams/platform/config.json',
        taskListPath: '/home/.claude/tasks/platform/',
      },
    ])
  })

  test('uses the agent id when no display name exists', () => {
    expect(
      getTeamContextAttachment(
        [],
        dependencies({ getAgentName: () => undefined }),
      )[0]?.agentName,
    ).toBe('agent-1')
  })

  test('skips non-team sessions and conversations with an assistant turn', () => {
    const assistantMessage = {
      type: 'assistant',
      message: { content: [] },
    } as Message

    expect(
      getTeamContextAttachment([], dependencies({ getTeamName: () => undefined })),
    ).toEqual([])
    expect(getTeamContextAttachment([assistantMessage], dependencies())).toEqual(
      [],
    )
  })
})
