import { describe, expect, test } from 'bun:test'
import {
  publishRemoteControlSystemInit,
  type RemoteControlSystemInitDependencies,
  type RemoteControlSystemInitRequest,
} from './publishRemoteControlSystemInit.js'

type TestCommand = { name: string; safe: boolean }
type TestAgent = { agentType: string }
type TestTarget = { id: string }
type TestMessage = { kind: 'init' }

function request(
  events: string[],
  overrides: Partial<
    RemoteControlSystemInitRequest<TestCommand, TestAgent, TestTarget>
  > = {},
): RemoteControlSystemInitRequest<TestCommand, TestAgent, TestTarget> {
  return {
    isCancelled() {
      events.push('cancelled')
      return false
    },
    readSnapshot() {
      events.push('snapshot')
      return {
        model: 'model',
        permissionMode: 'default',
        commands: [
          { name: 'safe', safe: true },
          { name: 'unsafe', safe: false },
        ],
        agents: [{ agentType: 'agent' }],
        fastMode: true,
      }
    },
    getTarget() {
      events.push('target')
      return { id: 'target' }
    },
    ...overrides,
  }
}

function dependencies(
  events: string[],
  overrides: Partial<
    RemoteControlSystemInitDependencies<
      TestCommand,
      TestAgent,
      TestTarget,
      { name: string },
      TestMessage
    >
  > = {},
): RemoteControlSystemInitDependencies<
  TestCommand,
  TestAgent,
  TestTarget,
  { name: string },
  TestMessage
> {
  return {
    async loadSkills() {
      events.push('skills')
      return [{ name: 'skill' }]
    },
    isCommandSafe(command) {
      events.push(`safe:${command.name}`)
      return command.safe
    },
    buildMessage(metadata) {
      events.push('build')
      expect(metadata).toEqual({
        tools: [],
        mcpClients: [],
        model: 'model',
        permissionMode: 'default',
        commands: [{ name: 'safe', safe: true }],
        agents: [{ agentType: 'agent' }],
        skills: [{ name: 'skill' }],
        plugins: [],
        fastMode: true,
      })
      return { kind: 'init' }
    },
    sendMessage(target, message) {
      events.push(`send:${target.id}:${message.kind}`)
    },
    onError(error) {
      throw error
    },
    ...overrides,
  }
}

describe('remote control system/init Application flow', () => {
  test('loads, snapshots, filters, builds, and sends in established order', async () => {
    const events: string[] = []

    await publishRemoteControlSystemInit(
      request(events),
      dependencies(events),
    )

    expect(events).toEqual([
      'skills',
      'cancelled',
      'snapshot',
      'target',
      'safe:safe',
      'safe:unsafe',
      'build',
      'send:target:init',
    ])
  })

  test('stops after skill loading when the effect was cancelled', async () => {
    const events: string[] = []

    await publishRemoteControlSystemInit(
      request(events, {
        isCancelled() {
          events.push('cancelled')
          return true
        },
      }),
      dependencies(events),
    )

    expect(events).toEqual(['skills', 'cancelled'])
  })

  test('reads the latest snapshot but does not build without a target', async () => {
    const events: string[] = []

    await publishRemoteControlSystemInit(
      request(events, {
        getTarget() {
          events.push('target')
          return null
        },
      }),
      dependencies(events),
    )

    expect(events).toEqual(['skills', 'cancelled', 'snapshot', 'target'])
  })

  test('reports loading and delivery failures without rejecting', async () => {
    const loadEvents: string[] = []
    const loadError = new Error('load failed')
    await publishRemoteControlSystemInit(
      request(loadEvents),
      dependencies(loadEvents, {
        async loadSkills() {
          throw loadError
        },
        onError(error) {
          loadEvents.push(`error:${(error as Error).message}`)
        },
      }),
    )
    expect(loadEvents).toEqual(['error:load failed'])

    const sendEvents: string[] = []
    const sendError = new Error('send failed')
    await publishRemoteControlSystemInit(
      request(sendEvents),
      dependencies(sendEvents, {
        sendMessage() {
          throw sendError
        },
        onError(error) {
          sendEvents.push(`error:${(error as Error).message}`)
        },
      }),
    )
    expect(sendEvents.at(-1)).toBe('error:send failed')
  })

  test('preserves error-handler failures like the fire-and-forget path', async () => {
    const loggingError = new Error('logger failed')

    await expect(
      publishRemoteControlSystemInit(
        request([]),
        dependencies([], {
          async loadSkills() {
            throw new Error('load failed')
          },
          onError() {
            throw loggingError
          },
        }),
      ),
    ).rejects.toBe(loggingError)
  })

  test('keeps UI, SDK, bridge, runtime, and feature gates out of Application', async () => {
    const source = await Bun.file(
      new URL('./publishRemoteControlSystemInit.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('react')
    expect(source).not.toContain('SDK')
    expect(source).not.toContain('bridge/replBridge')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('getFeatureValue')
    expect(source).not.toContain('writeSdkMessages')
  })
})
