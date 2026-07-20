import { describe, expect, test } from 'bun:test'
import { isValidElement } from 'react'
import stripAnsi from 'strip-ansi'
import type { WorkspaceDirectoryUseCase } from '../../application/permissions/workspaceDirectory.js'
import type { AddDirectoryResult } from '../../domain/permissions/workspaceDirectory.js'
import type { ToolPermissionContext } from '../../Tool.js'
import type { LocalJSXCommandContext } from '../../types/command.js'
import {
  AddWorkspaceDirectory,
  type AddWorkspaceDirectoryProps,
} from '../permissions/AddWorkspaceDirectory.js'
import {
  formatAddedWorkspaceDirectory,
  runAddDirCommand,
} from './addDir.js'

const permissionContext = {
  additionalWorkingDirectories: new Map(),
} as unknown as ToolPermissionContext

function createContext(events: unknown[]): LocalJSXCommandContext {
  let state = { toolPermissionContext: permissionContext }
  return {
    getAppState: () => state,
    setAppState: update => {
      state = update(state as never) as typeof state
      events.push(['state', state.toolPermissionContext])
    },
  } as unknown as LocalJSXCommandContext
}

function createUseCase(
  events: unknown[],
  validation: AddDirectoryResult = {
    resultType: 'success',
    absolutePath: '/resolved/external',
  },
  persistenceError?: unknown,
): WorkspaceDirectoryUseCase<ToolPermissionContext> {
  return {
    validate: async (path, context) => {
      events.push(['validate', path, context])
      return validation
    },
    complete: async path => {
      events.push(['complete', path])
      return []
    },
    add: (input, runtime) => {
      events.push(['add', input, runtime.getPermissionContext()])
      runtime.setPermissionContext(permissionContext)
      return persistenceError === undefined
        ? { kind: 'added' }
        : { kind: 'persistence-failed', error: persistenceError }
    },
  }
}

describe('/add-dir presentation', () => {
  test('shows injected input UI without validating an omitted argument', async () => {
    const events: unknown[] = []
    const useCase = createUseCase(events)
    const onDone = () => {}
    const result = await runAddDirCommand(
      useCase,
      onDone,
      createContext(events),
      '   ',
    )

    expect(isValidElement<AddWorkspaceDirectoryProps>(result)).toBe(true)
    if (!isValidElement<AddWorkspaceDirectoryProps>(result)) {
      throw new Error('expected workspace directory input')
    }
    expect(result.type).toBe(AddWorkspaceDirectory)
    expect(result.props.workspaceDirectory).toBe(useCase)
    expect(result.props.directoryPath).toBeUndefined()
    expect(events).toEqual([])
  })

  test('trims and validates an argument before rendering confirmation', async () => {
    const events: unknown[] = []
    const useCase = createUseCase(events)
    const result = await runAddDirCommand(
      useCase,
      () => {},
      createContext(events),
      '  ../external  ',
    )

    expect(isValidElement<AddWorkspaceDirectoryProps>(result)).toBe(true)
    if (!isValidElement<AddWorkspaceDirectoryProps>(result)) {
      throw new Error('expected workspace directory confirmation')
    }
    expect(result.props.directoryPath).toBe('/resolved/external')
    expect(events).toEqual([
      ['validate', '../external', permissionContext],
    ])
  })

  test('formats persistence failure after the use case has applied access', async () => {
    const events: unknown[] = []
    const error = new Error('settings read-only')
    const useCase = createUseCase(events, undefined, error)
    const result = await runAddDirCommand(
      useCase,
      message => events.push(['done', stripAnsi(message ?? '')]),
      createContext(events),
      '../external',
    )
    if (!isValidElement<AddWorkspaceDirectoryProps>(result)) {
      throw new Error('expected workspace directory confirmation')
    }

    await result.props.onAddDirectory('/resolved/external', true)
    expect(events.slice(1)).toEqual([
      [
        'add',
        { path: '/resolved/external', remember: true },
        permissionContext,
      ],
      ['state', permissionContext],
      [
        'done',
        'Added /resolved/external as a working directory. Failed to save to local settings: settings read-only · /permissions to manage',
      ],
    ])
  })

  test('returns the historical validation and cancellation messages', async () => {
    const events: unknown[] = []
    const failed = await runAddDirCommand(
      createUseCase(events, {
        resultType: 'pathNotFound',
        directoryPath: 'missing',
        absolutePath: '/workspace/missing',
      }),
      () => {},
      createContext(events),
      'missing',
    )
    expect(isValidElement(failed)).toBe(true)
    if (!isValidElement<{ message: string }>(failed)) {
      throw new Error('expected add directory error')
    }
    expect(stripAnsi(failed.props.message)).toBe(
      'Path /workspace/missing was not found.',
    )

    const cancelledEvents: unknown[] = []
    const confirmation = await runAddDirCommand(
      createUseCase(cancelledEvents),
      message => cancelledEvents.push(stripAnsi(message ?? '')),
      createContext(cancelledEvents),
      '../external',
    )
    if (!isValidElement<AddWorkspaceDirectoryProps>(confirmation)) {
      throw new Error('expected workspace directory confirmation')
    }
    confirmation.props.onCancel()
    expect(cancelledEvents.at(-1)).toBe(
      'Did not add /resolved/external as a working directory.',
    )
  })

  test('preserves success message variants', () => {
    expect(stripAnsi(formatAddedWorkspaceDirectory('/external', false))).toBe(
      'Added /external as a working directory for this session · /permissions to manage',
    )
    expect(stripAnsi(formatAddedWorkspaceDirectory('/external', true))).toBe(
      'Added /external as a working directory and saved to local settings · /permissions to manage',
    )
    expect(
      stripAnsi(formatAddedWorkspaceDirectory('/external', true, 'failure')),
    ).toBe(
      'Added /external as a working directory. Failed to save to local settings: Unknown error · /permissions to manage',
    )
  })
})
