import { describe, expect, test } from 'bun:test'
import {
  createWorkspaceDirectoryUseCase,
  type WorkspaceDirectoryDependencies,
} from './workspaceDirectory.js'

type Context = { value: string }

function createDependencies(
  events: unknown[],
  overrides: Partial<WorkspaceDirectoryDependencies<Context>> = {},
): WorkspaceDirectoryDependencies<Context> {
  return {
    resolvePath: path => {
      events.push(['resolve', path])
      return `/resolved/${path}`
    },
    inspectPath: async path => {
      events.push(['inspect', path])
      return 'directory'
    },
    listWorkingDirectories: context => {
      events.push(['working-directories', context])
      return ['/workspace']
    },
    pathInWorkingDirectory: (path, workingDirectory) => {
      events.push(['contains', path, workingDirectory])
      return false
    },
    completePath: async path => {
      events.push(['complete', path])
      return [
        {
          id: '/workspace/src',
          displayText: 'src/',
          description: 'directory',
          metadata: { type: 'directory' },
        },
      ]
    },
    applyPermissionUpdate: (context, update) => {
      events.push(['apply', context, update])
      return { value: `${context.value}:updated` }
    },
    persistPermissionUpdate: update => {
      events.push(['persist', update])
    },
    synchronizeRuntimeDirectory: path => {
      events.push(['synchronize', path])
    },
    ...overrides,
  }
}

describe('workspace directory application flow', () => {
  test('returns empty input before resolving or inspecting paths', async () => {
    const events: unknown[] = []
    const useCase = createWorkspaceDirectoryUseCase(
      createDependencies(events),
    )

    expect(await useCase.validate('', { value: 'context' })).toEqual({
      resultType: 'emptyPath',
    })
    expect(events).toEqual([])
  })

  test('resolves, inspects, and applies containment rules in order', async () => {
    const events: unknown[] = []
    const useCase = createWorkspaceDirectoryUseCase(
      createDependencies(events, {
        pathInWorkingDirectory: (path, workingDirectory) => {
          events.push(['contains', path, workingDirectory])
          return true
        },
      }),
    )

    expect(
      await useCase.validate('candidate', { value: 'context' }),
    ).toEqual({
      resultType: 'alreadyInWorkingDirectory',
      directoryPath: 'candidate',
      workingDir: '/workspace',
    })
    expect(events).toEqual([
      ['resolve', 'candidate'],
      ['inspect', '/resolved/candidate'],
      ['working-directories', { value: 'context' }],
      ['contains', '/resolved/candidate', '/workspace'],
    ])
  })

  test('does not read working directories for missing and non-directory paths', async () => {
    for (const pathKind of ['notFound', 'notADirectory'] as const) {
      const events: unknown[] = []
      const useCase = createWorkspaceDirectoryUseCase(
        createDependencies(events, {
          inspectPath: async path => {
            events.push(['inspect', path])
            return pathKind
          },
        }),
      )
      await useCase.validate('candidate', { value: 'context' })
      expect(events).toEqual([
        ['resolve', 'candidate'],
        ['inspect', '/resolved/candidate'],
      ])
    }
  })

  test('delegates completion through the injected port', async () => {
    const events: unknown[] = []
    const useCase = createWorkspaceDirectoryUseCase(
      createDependencies(events),
    )

    expect(await useCase.complete('/workspace/s')).toEqual([
      {
        id: '/workspace/src',
        displayText: 'src/',
        description: 'directory',
        metadata: { type: 'directory' },
      },
    ])
    expect(events).toEqual([['complete', '/workspace/s']])
  })

  test('applies session permission before runtime synchronization', () => {
    const events: unknown[] = []
    const useCase = createWorkspaceDirectoryUseCase(
      createDependencies(events),
    )
    let context = { value: 'initial' }

    expect(
      useCase.add(
        { path: '/external', remember: false },
        {
          getPermissionContext: () => {
            events.push('get-context')
            return context
          },
          setPermissionContext: updated => {
            events.push(['set-context', updated])
            context = updated
          },
        },
      ),
    ).toEqual({ kind: 'added' })
    expect(events).toEqual([
      'get-context',
      [
        'apply',
        { value: 'initial' },
        {
          type: 'addDirectories',
          directories: ['/external'],
          destination: 'session',
        },
      ],
      ['set-context', { value: 'initial:updated' }],
      ['synchronize', '/external'],
    ])
  })

  test('reports only persistence failures after state and runtime updates', () => {
    const events: unknown[] = []
    const error = new Error('settings read-only')
    const useCase = createWorkspaceDirectoryUseCase(
      createDependencies(events, {
        persistPermissionUpdate: update => {
          events.push(['persist', update])
          throw error
        },
      }),
    )

    expect(
      useCase.add(
        { path: '/external', remember: true },
        {
          getPermissionContext: () => ({ value: 'initial' }),
          setPermissionContext: updated => {
            events.push(['set-context', updated])
          },
        },
      ),
    ).toEqual({ kind: 'persistence-failed', error })
    expect(events.at(-2)).toEqual(['synchronize', '/external'])
    expect(events.at(-1)).toEqual([
      'persist',
      {
        type: 'addDirectories',
        directories: ['/external'],
        destination: 'localSettings',
      },
    ])
  })

  test('supports permission UI composition without runtime synchronization', () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events)
    const { synchronizeRuntimeDirectory: _unused, ...withoutSynchronization } =
      dependencies
    const useCase = createWorkspaceDirectoryUseCase(withoutSynchronization)

    useCase.add(
      { path: '/external', remember: false },
      {
        getPermissionContext: () => ({ value: 'initial' }),
        setPermissionContext: updated => {
          events.push(['set-context', updated])
        },
      },
    )
    expect(events.some(event => Array.isArray(event) && event[0] === 'synchronize')).toBe(
      false,
    )
  })
})
