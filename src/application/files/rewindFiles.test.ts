import { describe, expect, test } from 'bun:test'
import { rewindFiles } from './rewindFiles.js'

type State = { checkpoints: string[] }

function createDependencies(overrides: Partial<Parameters<typeof rewindFiles<State>>[1]> = {}) {
  const events: string[] = []
  const dependencies = {
    isEnabled: () => {
      events.push('enabled')
      return true
    },
    getFileHistoryState: () => {
      events.push('state')
      return { checkpoints: ['message-1'] }
    },
    canRestore: (state: State, userMessageId: string) => {
      events.push(`can-restore:${state.checkpoints.join(',')}:${userMessageId}`)
      return state.checkpoints.includes(userMessageId)
    },
    getDiffStats: async (state: State, userMessageId: string) => {
      events.push(`diff:${state.checkpoints.join(',')}:${userMessageId}`)
      return { filesChanged: ['src/a.ts'], insertions: 2, deletions: 1 }
    },
    rewind: async (userMessageId: string) => {
      events.push(`rewind:${userMessageId}`)
    },
    getErrorMessage: (error: unknown) => `message:${String(error)}`,
    ...overrides,
  }
  return { dependencies, events }
}

describe('rewind files application flow', () => {
  test('returns disabled policy without reading state', async () => {
    const { dependencies, events } = createDependencies({
      isEnabled: () => {
        events.push('enabled')
        return false
      },
    })

    await expect(
      rewindFiles({ userMessageId: 'message-1', dryRun: false }, dependencies),
    ).resolves.toEqual({
      canRewind: false,
      error: 'File rewinding is not enabled.',
    })
    expect(events).toEqual(['enabled'])
  })

  test('rejects a message without a checkpoint', async () => {
    const { dependencies, events } = createDependencies()

    await expect(
      rewindFiles({ userMessageId: 'missing', dryRun: false }, dependencies),
    ).resolves.toEqual({
      canRewind: false,
      error: 'No file checkpoint found for this message.',
    })
    expect(events).toEqual([
      'enabled',
      'state',
      'can-restore:message-1:missing',
    ])
  })

  test('returns dry-run diff stats without rewinding', async () => {
    const { dependencies, events } = createDependencies()

    await expect(
      rewindFiles({ userMessageId: 'message-1', dryRun: true }, dependencies),
    ).resolves.toEqual({
      canRewind: true,
      filesChanged: ['src/a.ts'],
      insertions: 2,
      deletions: 1,
    })
    expect(events).toEqual([
      'enabled',
      'state',
      'can-restore:message-1:message-1',
      'diff:message-1:message-1',
    ])
  })

  test('rewinds through the injected side-effect port', async () => {
    const { dependencies, events } = createDependencies()

    await expect(
      rewindFiles({ userMessageId: 'message-1', dryRun: false }, dependencies),
    ).resolves.toEqual({ canRewind: true })
    expect(events).toEqual([
      'enabled',
      'state',
      'can-restore:message-1:message-1',
      'rewind:message-1',
    ])
  })

  test('formats rewind failures while preserving the established prefix', async () => {
    const failure = new Error('disk unavailable')
    const { dependencies } = createDependencies({
      rewind: async () => {
        throw failure
      },
    })

    await expect(
      rewindFiles({ userMessageId: 'message-1', dryRun: false }, dependencies),
    ).resolves.toEqual({
      canRewind: false,
      error: 'Failed to rewind: message:Error: disk unavailable',
    })
  })

  test('keeps policy and orchestration independent of CLI, SDK, and runtime details', async () => {
    const source = await Bun.file(
      new URL('./rewindFiles.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@anthropic-ai')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('fileHistory')
  })
})
