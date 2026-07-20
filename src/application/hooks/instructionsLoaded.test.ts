import { describe, expect, test } from 'bun:test'
import {
  dispatchEagerInstructionsLoadedHooks,
  type InstructionsLoadedHookRuntime,
} from './instructionsLoaded.js'

describe('eager instructions-loaded hook application flow', () => {
  test('skips execution when the composed runtime has no hook', async () => {
    let executionCount = 0
    const runtime: InstructionsLoadedHookRuntime = {
      hasInstructionsLoadedHook: () => false,
      executeInstructionsLoadedHooks: async () => {
        executionCount += 1
      },
    }

    await dispatchEagerInstructionsLoadedHooks(
      [{ path: '/project/CLAUDE.md', type: 'Project' }],
      'session_start',
      async () => runtime,
    )

    expect(executionCount).toBe(0)
  })

  test('filters memory systems and preserves include and fire-and-forget semantics', async () => {
    const calls: unknown[][] = []
    let finishExecution: () => void = () => undefined
    const executionPending = new Promise<void>(resolve => {
      finishExecution = resolve
    })
    const runtime: InstructionsLoadedHookRuntime = {
      hasInstructionsLoadedHook: () => true,
      executeInstructionsLoadedHooks: (...args) => {
        calls.push(args)
        return executionPending
      },
    }

    await dispatchEagerInstructionsLoadedHooks(
      [
        { path: '/user/CLAUDE.md', type: 'User' },
        {
          path: '/project/rules/child.md',
          type: 'Project',
          parent: '/project/CLAUDE.md',
          globs: ['src/**'],
        },
        { path: '/memory/MEMORY.md', type: 'AutoMem' },
        { path: '/team/MEMORY.md', type: 'TeamMem' },
      ],
      'compact',
      async () => runtime,
    )

    expect(calls).toEqual([
      [
        '/user/CLAUDE.md',
        'User',
        'compact',
        { globs: undefined, parentFilePath: undefined },
      ],
      [
        '/project/rules/child.md',
        'Project',
        'include',
        {
          globs: ['src/**'],
          parentFilePath: '/project/CLAUDE.md',
        },
      ],
    ])
    finishExecution()
    await executionPending
  })
})
