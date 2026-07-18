import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  renameSession,
  type RenameSessionDependencies,
  type RenameSessionInput,
} from './renameSession.js'

const messages = [] as Message[]
const signal = new AbortController().signal

function createInput(
  overrides: Partial<RenameSessionInput> = {},
): RenameSessionInput {
  return {
    requestedName: 'new-name',
    messages,
    signal,
    getBridgeSessionId: () => undefined,
    ...overrides,
  }
}

function createDependencies(
  overrides: Partial<RenameSessionDependencies> = {},
): RenameSessionDependencies {
  return {
    isTeammate: () => false,
    generateName: async () => 'generated-name',
    getPersistenceTarget: () => ({
      sessionId: 'session-1',
      transcriptPath: '/tmp/session-1.jsonl',
    }),
    persistCustomTitle: async () => {},
    persistAgentName: async () => {},
    startBridgeTitleSync: () => {},
    ...overrides,
  }
}

describe('rename session application flow', () => {
  test('rejects teammate sessions before generating or persisting a name', async () => {
    const events: string[] = []
    const result = await renameSession(
      createDependencies({
        isTeammate: () => true,
        generateName: async () => {
          events.push('generate')
          return 'unused'
        },
        persistCustomTitle: async () => {
          events.push('custom-title')
        },
      }),
      createInput(),
    )

    expect(result).toEqual({ kind: 'forbidden-for-teammate' })
    expect(events).toEqual([])
  })

  test('reports an unavailable generated name without touching session state', async () => {
    const events: string[] = []
    const result = await renameSession(
      createDependencies({
        generateName: async (receivedMessages, receivedSignal) => {
          expect(receivedMessages).toBe(messages)
          expect(receivedSignal).toBe(signal)
          events.push('generate')
          return null
        },
        getPersistenceTarget: () => {
          events.push('target')
          return { sessionId: 'unused', transcriptPath: 'unused' }
        },
      }),
      createInput({ requestedName: '' }),
    )

    expect(result).toEqual({ kind: 'name-unavailable' })
    expect(events).toEqual(['generate'])
  })

  test('persists a trimmed explicit name in the established side-effect order', async () => {
    const events: string[] = []
    const target = {
      sessionId: 'session-1',
      transcriptPath: '/tmp/session-1.jsonl',
    }
    const result = await renameSession(
      createDependencies({
        generateName: async () => {
          throw new Error('explicit names must not call the generator')
        },
        getPersistenceTarget: () => {
          events.push('target')
          return target
        },
        persistCustomTitle: async (receivedTarget, name) => {
          expect(receivedTarget).toBe(target)
          events.push(`custom:${name}`)
        },
        startBridgeTitleSync: (bridgeSessionId, name) => {
          events.push(`bridge:${bridgeSessionId}:${name}`)
        },
        persistAgentName: async (receivedTarget, name) => {
          expect(receivedTarget).toBe(target)
          events.push(`agent:${name}`)
        },
      }),
      createInput({
        requestedName: '  explicit-name  ',
        getBridgeSessionId: () => {
          events.push('bridge-id')
          return 'bridge-1'
        },
      }),
    )

    expect(result).toEqual({ kind: 'renamed', name: 'explicit-name' })
    expect(events).toEqual([
      'target',
      'custom:explicit-name',
      'bridge-id',
      'bridge:bridge-1:explicit-name',
      'agent:explicit-name',
    ])
  })

  test('uses the generated name and skips bridge synchronization without an ID', async () => {
    const events: string[] = []
    const result = await renameSession(
      createDependencies({
        generateName: async () => {
          events.push('generate')
          return 'generated-name'
        },
        persistCustomTitle: async (_target, name) => {
          events.push(`custom:${name}`)
        },
        persistAgentName: async (_target, name) => {
          events.push(`agent:${name}`)
        },
        startBridgeTitleSync: () => {
          events.push('bridge')
        },
      }),
      createInput({ requestedName: '   ' }),
    )

    expect(result).toEqual({ kind: 'renamed', name: 'generated-name' })
    expect(events).toEqual([
      'generate',
      'custom:generated-name',
      'agent:generated-name',
    ])
  })
})
