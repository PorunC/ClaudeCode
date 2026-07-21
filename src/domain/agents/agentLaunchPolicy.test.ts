import { describe, expect, test } from 'bun:test'
import {
  AGENT_AUTO_BACKGROUND_DELAY_MS,
  isAgentBackgroundRequested,
  resolveAgentAutoBackgroundMs,
  shouldRunAgentAsync,
} from './agentLaunchPolicy.js'

const noBackgroundRequest = {
  explicitlyRequested: false,
  definitionRequestsBackground: false,
  backgroundTasksDisabled: false,
}

const noAsyncRequest = {
  ...noBackgroundRequest,
  coordinatorMode: false,
  forkSubagentEnabled: false,
  assistantForceAsync: false,
  proactiveActive: false,
}

describe('Agent launch policy', () => {
  test('reports explicit or definition background requests unless disabled', () => {
    expect(isAgentBackgroundRequested(noBackgroundRequest)).toBe(false)
    expect(
      isAgentBackgroundRequested({
        ...noBackgroundRequest,
        explicitlyRequested: true,
      }),
    ).toBe(true)
    expect(
      isAgentBackgroundRequested({
        ...noBackgroundRequest,
        definitionRequestsBackground: true,
      }),
    ).toBe(true)
    expect(
      isAgentBackgroundRequested({
        ...noBackgroundRequest,
        explicitlyRequested: true,
        backgroundTasksDisabled: true,
      }),
    ).toBe(false)
  })

  test('honors every force-async source while preserving the disable gate', () => {
    const forceFlags = [
      'coordinatorMode',
      'forkSubagentEnabled',
      'assistantForceAsync',
      'proactiveActive',
    ] as const

    for (const flag of forceFlags) {
      expect(
        shouldRunAgentAsync({
          ...noAsyncRequest,
          [flag]: true,
        }),
      ).toBe(true)
    }

    expect(
      shouldRunAgentAsync({
        ...noAsyncRequest,
        coordinatorMode: true,
        backgroundTasksDisabled: true,
      }),
    ).toBe(false)
  })

  test('resolves the established auto-background delay from rollout inputs', () => {
    expect(
      resolveAgentAutoBackgroundMs({
        environmentEnabled: false,
        rolloutEnabled: false,
      }),
    ).toBe(0)
    expect(
      resolveAgentAutoBackgroundMs({
        environmentEnabled: true,
        rolloutEnabled: false,
      }),
    ).toBe(AGENT_AUTO_BACKGROUND_DELAY_MS)
    expect(
      resolveAgentAutoBackgroundMs({
        environmentEnabled: false,
        rolloutEnabled: true,
      }),
    ).toBe(AGENT_AUTO_BACKGROUND_DELAY_MS)
  })
})
