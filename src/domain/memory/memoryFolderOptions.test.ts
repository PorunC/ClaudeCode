import { describe, expect, test } from 'bun:test'
import { buildMemoryFolderOptions } from './memoryFolderOptions.js'

describe('memory folder option domain model', () => {
  test('returns no folders when auto-memory is disabled', () => {
    expect(
      buildMemoryFolderOptions({ autoMemoryEnabled: false }),
    ).toEqual([])
  })

  test('orders auto, team, and configured agent folders', () => {
    expect(
      buildMemoryFolderOptions({
        autoMemoryEnabled: true,
        autoMemoryPath: '/memory/auto',
        teamMemoryPath: '/memory/auto/team',
        agentMemories: [
          {
            agentType: 'reviewer',
            scope: 'project',
            path: '/workspace/.claude/agent-memory/reviewer',
          },
          {
            agentType: 'planner',
            scope: 'user',
            path: '/home/user/.claude/agent-memory/planner',
          },
        ],
      }),
    ).toEqual([
      { kind: 'auto-memory', path: '/memory/auto' },
      { kind: 'team-memory', path: '/memory/auto/team' },
      {
        kind: 'agent-memory',
        agentType: 'reviewer',
        scope: 'project',
        path: '/workspace/.claude/agent-memory/reviewer',
      },
      {
        kind: 'agent-memory',
        agentType: 'planner',
        scope: 'user',
        path: '/home/user/.claude/agent-memory/planner',
      },
    ])
  })

  test('omits only the unavailable team folder', () => {
    expect(
      buildMemoryFolderOptions({
        autoMemoryEnabled: true,
        autoMemoryPath: '/memory/auto',
        agentMemories: [],
      }),
    ).toEqual([{ kind: 'auto-memory', path: '/memory/auto' }])
  })
})
