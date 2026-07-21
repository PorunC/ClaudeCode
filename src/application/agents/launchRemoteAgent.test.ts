import { describe, expect, test } from 'bun:test'
import {
  launchRemoteAgent,
  type RemoteAgentLaunchDependencies,
} from './launchRemoteAgent.js'

type TestContext = { name: string }

function createDependencies(
  events: string[],
  overrides: Partial<RemoteAgentLaunchDependencies<TestContext>> = {},
): RemoteAgentLaunchDependencies<TestContext> {
  return {
    checkEligibility: async () => {
      events.push('check-eligibility')
      return { eligible: true }
    },
    formatPreconditionError: error => `formatted:${String(error)}`,
    createSession: async input => {
      events.push(`create-session:${input.initialMessage}:${input.description}`)
      return { id: 'session-1' }
    },
    registerTask: input => {
      events.push(
        `register:${input.remoteTaskType}:${input.session.id}:${input.session.title}:${input.command}:${input.context.name}:${input.toolUseId ?? ''}`,
      )
      return { taskId: 'remote-task-1', sessionId: 'session-1' }
    },
    getSessionUrl: sessionId => `https://example.test/session/${sessionId}`,
    getOutputPath: taskId => `/tmp/${taskId}.jsonl`,
    logLaunch: agentType => events.push(`log:${agentType}`),
    ...overrides,
  }
}

describe('remote agent launch application flow', () => {
  test('preserves eligibility, teleport, registration, and telemetry order', async () => {
    const events: string[] = []
    const context = { name: 'tool-context' }

    await expect(
      launchRemoteAgent(createDependencies(events), {
        prompt: 'Inspect the repository',
        description: 'Inspect repository',
        signal: new AbortController().signal,
        context,
        toolUseId: 'tool-use-1',
        agentType: 'researcher',
      }),
    ).resolves.toEqual({
      status: 'remote_launched',
      taskId: 'remote-task-1',
      sessionUrl: 'https://example.test/session/session-1',
      description: 'Inspect repository',
      prompt: 'Inspect the repository',
      outputFile: '/tmp/remote-task-1.jsonl',
    })
    expect(events).toEqual([
      'check-eligibility',
      'create-session:Inspect the repository:Inspect repository',
      'register:remote-agent:session-1:Inspect repository:Inspect the repository:tool-context:tool-use-1',
      'log:researcher',
    ])
  })

  test('formats all eligibility failures without creating a session', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      checkEligibility: async () => ({
        eligible: false,
        errors: ['login', 'repository'],
      }),
    })

    await expect(
      launchRemoteAgent(dependencies, {
        prompt: 'Inspect the repository',
        description: 'Inspect repository',
        signal: new AbortController().signal,
        context: { name: 'tool-context' },
        agentType: 'researcher',
      }),
    ).rejects.toThrow(
      'Cannot launch remote agent:\nformatted:login\nformatted:repository',
    )
    expect(events).toEqual([])
  })

  test('uses the bundle failure hint when session creation returns null', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      createSession: async input => {
        input.onBundleFail('Bundle upload failed')
        return null
      },
    })

    await expect(
      launchRemoteAgent(dependencies, {
        prompt: 'Inspect the repository',
        description: 'Inspect repository',
        signal: new AbortController().signal,
        context: { name: 'tool-context' },
        agentType: 'researcher',
      }),
    ).rejects.toThrow('Bundle upload failed')
    expect(events).toEqual(['check-eligibility'])
  })

  test('falls back to the standard session error without a bundle hint', async () => {
    const dependencies = createDependencies([], {
      createSession: async () => null,
    })

    await expect(
      launchRemoteAgent(dependencies, {
        prompt: 'Inspect the repository',
        description: 'Inspect repository',
        signal: new AbortController().signal,
        context: { name: 'tool-context' },
        agentType: 'researcher',
      }),
    ).rejects.toThrow('Failed to create remote session')
  })
})
