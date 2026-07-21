import { describe, expect, test } from 'bun:test'
import { resolveAgentLaunchRoute } from './agentSelectionPolicy.js'

describe('Agent launch route policy', () => {
  test('explicit agent types take precedence over the fork gate', () => {
    expect(
      resolveAgentLaunchRoute({
        requestedAgentType: 'researcher',
        forkSubagentEnabled: true,
        generalPurposeAgentType: 'general-purpose',
      }),
    ).toEqual({ kind: 'named', agentType: 'researcher' })
  })

  test('omitted types select fork or general-purpose by gate state', () => {
    expect(
      resolveAgentLaunchRoute({
        forkSubagentEnabled: true,
        generalPurposeAgentType: 'general-purpose',
      }),
    ).toEqual({ kind: 'fork' })
    expect(
      resolveAgentLaunchRoute({
        forkSubagentEnabled: false,
        generalPurposeAgentType: 'general-purpose',
      }),
    ).toEqual({ kind: 'named', agentType: 'general-purpose' })
  })
})
