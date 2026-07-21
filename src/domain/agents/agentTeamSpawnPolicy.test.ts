import { describe, expect, test } from 'bun:test'
import {
  resolveAgentTeamName,
  validateInProcessAgentBackgroundRequest,
  validateInProcessAgentDefinitionBackground,
  validateNestedAgentTeamSpawn,
} from './agentTeamSpawnPolicy.js'

describe('Agent Teams spawn policy', () => {
  test('rejects an explicit team when the feature is disabled', () => {
    expect(() =>
      resolveAgentTeamName({
        teamsEnabled: false,
        requestedTeamName: 'team-a',
      }),
    ).toThrow('Agent Teams is not yet available on your plan.')
  })

  test('does not resolve an implicit team while the feature is disabled', () => {
    expect(
      resolveAgentTeamName({
        teamsEnabled: false,
        currentTeamName: 'team-a',
      }),
    ).toBeUndefined()
  })

  test('prefers an explicit team over the current context', () => {
    expect(
      resolveAgentTeamName({
        teamsEnabled: true,
        requestedTeamName: 'requested',
        currentTeamName: 'current',
      }),
    ).toBe('requested')
    expect(
      resolveAgentTeamName({
        teamsEnabled: true,
        currentTeamName: 'current',
      }),
    ).toBe('current')
  })

  test('rejects nested teammates but permits ordinary subagents', () => {
    expect(() =>
      validateNestedAgentTeamSpawn({
        teamName: 'team-a',
        isTeammate: true,
        hasSpawnName: true,
      }),
    ).toThrow(
      'Teammates cannot spawn other teammates — the team roster is flat. To spawn a subagent instead, omit the `name` parameter.',
    )
    expect(() =>
      validateNestedAgentTeamSpawn({
        teamName: 'team-a',
        isTeammate: true,
        hasSpawnName: false,
      }),
    ).not.toThrow()
  })

  test('rejects background requests from in-process teammates', () => {
    expect(() =>
      validateInProcessAgentBackgroundRequest({
        teamName: 'team-a',
        isInProcessTeammate: true,
        runInBackground: true,
      }),
    ).toThrow(
      'In-process teammates cannot spawn background agents. Use run_in_background=false for synchronous subagents.',
    )
    expect(() =>
      validateInProcessAgentBackgroundRequest({
        teamName: 'team-a',
        isInProcessTeammate: true,
        runInBackground: false,
      }),
    ).not.toThrow()
  })

  test('rejects a background agent definition for in-process teammates', () => {
    expect(() =>
      validateInProcessAgentDefinitionBackground({
        teamName: 'team-a',
        isInProcessTeammate: true,
        agentType: 'researcher',
        definitionRequestsBackground: true,
      }),
    ).toThrow(
      "In-process teammates cannot spawn background agents. Agent 'researcher' has background: true in its definition.",
    )
  })
})
