import { describe, expect, test } from 'bun:test'
import { isValidElement } from 'react'
import type { WorktreeExitUseCase } from '../application/worktree/exitWorktree.js'
import { ExitFlow } from '../presentation/commands/ExitFlow.js'
import type { LocalJSXCommandOnDone } from '../types/command.js'
import { createExitCommandCall } from './sessionExit.js'

describe('session exit Bootstrap composition', () => {
  test('reads the gate per invocation and binds every runtime port', async () => {
    const events: string[] = []
    let backgroundSessionsEnabled = true
    const call = createExitCommandCall({
      isBackgroundSessionsEnabled: () => {
        events.push('gate')
        return backgroundSessionsEnabled
      },
      isBackgroundSession: () => {
        events.push('background')
        return true
      },
      isWorktreeSessionActive: () => {
        events.push('worktree')
        return false
      },
      detachBackgroundClient: () => events.push('detach'),
      getGoodbyeMessage: () => {
        events.push('goodbye')
        return 'Goodbye!'
      },
      shutdown: async (exitCode, reason) => {
        events.push(`shutdown:${exitCode}:${reason}`)
      },
      worktreeExit: {
        getCurrentSession: () => null,
        prepare: async () => {
          throw new Error('worktree exit must not prepare on this path')
        },
        execute: async () => {
          throw new Error('worktree exit must not execute on this path')
        },
      },
    })
    const onDone: LocalJSXCommandOnDone = message => {
      events.push(`done:${message}`)
    }

    await call(onDone, {} as never, '')
    backgroundSessionsEnabled = false
    await call(onDone, {} as never, '')

    expect(events).toEqual([
      'gate',
      'background',
      'done:undefined',
      'detach',
      'gate',
      'worktree',
      'goodbye',
      'done:Goodbye!',
      'shutdown:0:prompt_input_exit',
    ])
  })

  test('injects the composed worktree use case into the exit flow', async () => {
    const worktreeExit: WorktreeExitUseCase = {
      getCurrentSession: () => null,
      prepare: async () => {
        throw new Error('not invoked until the flow renders')
      },
      execute: async () => {
        throw new Error('not invoked until the user selects an option')
      },
    }
    const call = createExitCommandCall({
      isBackgroundSessionsEnabled: () => false,
      isBackgroundSession: () => false,
      isWorktreeSessionActive: () => true,
      detachBackgroundClient: () => {},
      getGoodbyeMessage: () => 'Goodbye!',
      shutdown: async () => {},
      worktreeExit,
    })

    const result = await call(() => {}, {} as never, '')

    expect(isValidElement(result)).toBe(true)
    if (!isValidElement<{ worktreeExit: WorktreeExitUseCase }>(result)) {
      throw new Error('expected composed ExitFlow')
    }
    expect(result.type).toBe(ExitFlow)
    expect(result.props.worktreeExit).toBe(worktreeExit)
  })
})
