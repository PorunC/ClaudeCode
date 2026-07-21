import { describe, expect, test } from 'bun:test'
import {
  createMemoryEditorUseCase,
  type MemoryEditorDependencies,
} from './editMemoryFile.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<MemoryEditorDependencies> = {},
): MemoryEditorDependencies {
  return {
    clearMemoryFileCaches: () => events.push(['clear']),
    primeMemoryFiles: async () => {
      events.push(['prime'])
    },
    getConfigHomeDirectory: () => {
      events.push(['config'])
      return '/home/user/.claude'
    },
    ensureDirectory: async path => {
      events.push(['directory', path])
    },
    ensureFile: async path => {
      events.push(['file', path])
    },
    editFile: path => {
      events.push(['edit', path])
    },
    getEditorEnvironment: () => {
      events.push(['environment'])
      return { source: '$VISUAL', value: 'code' }
    },
    getDisplayPath: path => {
      events.push(['display', path])
      return '~/.claude/CLAUDE.md'
    },
    logError: error => {
      events.push(['error', error])
    },
    ...overrides,
  }
}

describe('memory editor application use case', () => {
  test('clears and primes memory files in order', async () => {
    const events: unknown[] = []
    const memoryEditor = createMemoryEditorUseCase(
      createDependencies(events),
    )

    await memoryEditor.prepare()
    expect(events).toEqual([['clear'], ['prime']])
  })

  test('prepares a config memory file and completes after editing', async () => {
    const events: unknown[] = []
    const memoryEditor = createMemoryEditorUseCase(
      createDependencies(events),
    )
    const path = '/home/user/.claude/CLAUDE.md'

    await memoryEditor.open(path, result => {
      events.push(['complete', result])
    })
    expect(events).toEqual([
      ['config'],
      ['config'],
      ['directory', '/home/user/.claude'],
      ['file', path],
      ['edit', path],
      ['environment'],
      ['display', path],
      [
        'complete',
        {
          kind: 'opened',
          displayPath: '~/.claude/CLAUDE.md',
          editor: { source: '$VISUAL', value: 'code' },
        },
      ],
    ])
  })

  test('skips config directory creation for other memory paths', async () => {
    const events: unknown[] = []
    const memoryEditor = createMemoryEditorUseCase(
      createDependencies(events),
    )
    await memoryEditor.open('/workspace/CLAUDE.md', () => {})

    expect(events).not.toContainEqual([
      'directory',
      '/home/user/.claude',
    ])
    expect(events[0]).toEqual(['config'])
    expect(events[1]).toEqual(['file', '/workspace/CLAUDE.md'])
  })

  test('logs operation errors before reporting failure', async () => {
    const events: unknown[] = []
    const failure = new Error('editor failed')
    const memoryEditor = createMemoryEditorUseCase(
      createDependencies(events, {
        editFile: () => {
          throw failure
        },
      }),
    )

    await memoryEditor.open('/workspace/CLAUDE.md', result => {
      events.push(['complete', result])
    })
    expect(events.slice(-2)).toEqual([
      ['error', failure],
      ['complete', { kind: 'failed', error: failure }],
    ])
  })

  test('preserves success callback exceptions as a second failure completion', async () => {
    const events: unknown[] = []
    const callbackError = new Error('completion failed')
    const memoryEditor = createMemoryEditorUseCase(
      createDependencies(events),
    )

    await memoryEditor.open('/workspace/CLAUDE.md', result => {
      events.push(['complete', result])
      if (result.kind === 'opened') throw callbackError
    })
    expect(events.slice(-3)).toEqual([
      [
        'complete',
        {
          kind: 'opened',
          displayPath: '~/.claude/CLAUDE.md',
          editor: { source: '$VISUAL', value: 'code' },
        },
      ],
      ['error', callbackError],
      ['complete', { kind: 'failed', error: callbackError }],
    ])
  })
})
