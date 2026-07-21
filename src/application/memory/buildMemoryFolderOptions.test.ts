import { describe, expect, test } from 'bun:test'
import {
  createMemoryFolderOptionsUseCase,
  type MemoryFolderOptionsDependencies,
} from './buildMemoryFolderOptions.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<MemoryFolderOptionsDependencies> = {},
): MemoryFolderOptionsDependencies {
  return {
    isAutoMemoryEnabled: () => {
      events.push(['auto-enabled'])
      return true
    },
    getAutoMemoryPath: () => {
      events.push(['auto-path'])
      return '/memory/auto'
    },
    isTeamMemoryEnabled: () => {
      events.push(['team-enabled'])
      return true
    },
    getTeamMemoryPath: () => {
      events.push(['team-path'])
      return '/memory/auto/team'
    },
    getAgentMemoryPath: (agentType, scope) => {
      events.push(['agent-path', agentType, scope])
      return `/agents/${scope}/${agentType}`
    },
    ...overrides,
  }
}

describe('memory folder options application use case', () => {
  test('short-circuits every path dependency when auto-memory is disabled', () => {
    const events: unknown[] = []
    const useCase = createMemoryFolderOptionsUseCase(
      createDependencies(events, {
        isAutoMemoryEnabled: () => {
          events.push(['auto-enabled'])
          return false
        },
      }),
    )

    expect(
      useCase.list([{ agentType: 'reviewer', memory: 'project' }]),
    ).toEqual([])
    expect(events).toEqual([['auto-enabled']])
  })

  test('resolves team and configured agents in the established order', () => {
    const events: unknown[] = []
    const useCase = createMemoryFolderOptionsUseCase(
      createDependencies(events),
    )

    expect(
      useCase.list([
        { agentType: 'general-purpose' },
        { agentType: 'reviewer', memory: 'project' },
        { agentType: 'planner', memory: 'user' },
      ]),
    ).toEqual([
      { kind: 'auto-memory', path: '/memory/auto' },
      { kind: 'team-memory', path: '/memory/auto/team' },
      {
        kind: 'agent-memory',
        agentType: 'reviewer',
        scope: 'project',
        path: '/agents/project/reviewer',
      },
      {
        kind: 'agent-memory',
        agentType: 'planner',
        scope: 'user',
        path: '/agents/user/planner',
      },
    ])
    expect(events).toEqual([
      ['auto-enabled'],
      ['auto-path'],
      ['team-enabled'],
      ['team-path'],
      ['agent-path', 'reviewer', 'project'],
      ['agent-path', 'planner', 'user'],
    ])
  })

  test('does not resolve a team path when the team gate is disabled', () => {
    const events: unknown[] = []
    const useCase = createMemoryFolderOptionsUseCase(
      createDependencies(events, {
        isTeamMemoryEnabled: () => {
          events.push(['team-enabled'])
          return false
        },
      }),
    )

    expect(useCase.list([])).toEqual([
      { kind: 'auto-memory', path: '/memory/auto' },
    ])
    expect(events).toEqual([
      ['auto-enabled'],
      ['auto-path'],
      ['team-enabled'],
    ])
  })
})
