import { describe, expect, test } from 'bun:test'
import { selectAgentForLaunch, type SelectableAgent } from './selectAgentForLaunch.js'

type TestAgent = SelectableAgent & { label: string }

const forkAgent: TestAgent = { agentType: 'fork', label: 'fork' }
const activeAgents: TestAgent[] = [
  { agentType: 'general-purpose', label: 'general' },
  { agentType: 'researcher', label: 'research' },
  { agentType: 'denied', label: 'denied' },
]

function dependencies() {
  return {
    filterDeniedAgents: (agents: TestAgent[]) =>
      agents.filter(agent => agent.agentType !== 'denied'),
    getDenyRuleForAgent: () => ({ source: 'settings' }),
  }
}

function input(overrides: Partial<Parameters<typeof selectAgentForLaunch<TestAgent, object>>[0]> = {}) {
  return {
    forkSubagentEnabled: false,
    generalPurposeAgentType: 'general-purpose',
    forkAgent,
    activeAgents,
    permissionContext: {},
    agentToolName: 'Agent',
    dependencies: dependencies(),
    ...overrides,
  }
}

describe('Agent launch selection application flow', () => {
  test('selects the fork agent without invoking permission filtering', () => {
    let filtered = false
    const result = selectAgentForLaunch(
      input({
        forkSubagentEnabled: true,
        dependencies: {
          ...dependencies(),
          filterDeniedAgents: agents => {
            filtered = true
            return agents
          },
        },
      }),
    )

    expect(result).toEqual({ selectedAgent: forkAgent, isForkPath: true })
    expect(filtered).toBe(false)
  })

  test('filters by allowed types before selecting a named agent', () => {
    const result = selectAgentForLaunch(
      input({
        requestedAgentType: 'researcher',
        allowedAgentTypes: ['researcher'],
      }),
    )

    expect(result).toEqual({
      selectedAgent: activeAgents[1],
      isForkPath: false,
    })
  })

  test('preserves denied and unavailable agent errors', () => {
    expect(() =>
      selectAgentForLaunch(input({ requestedAgentType: 'denied' })),
    ).toThrow(
      "Agent type 'denied' has been denied by permission rule 'Agent(denied)' from settings.",
    )
    expect(() =>
      selectAgentForLaunch(input({ requestedAgentType: 'missing' })),
    ).toThrow('Agent type \'missing\' not found. Available agents: general-purpose, researcher')
  })
})
