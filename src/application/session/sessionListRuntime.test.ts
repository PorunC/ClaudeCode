import { describe, expect, test } from 'bun:test'
import {
  loadSessionListWorkspace,
  type SessionListWorkspaceDependencies,
} from './sessionListRuntime.js'

describe('session list workspace application flow', () => {
  test('starts both reads and projects their results independently', async () => {
    const events: unknown[] = []
    const dependencies: SessionListWorkspaceDependencies = {
      getBranch: async () => {
        events.push(['read-branch'])
        return 'main'
      },
      getWorktreePaths: async cwd => {
        events.push(['read-worktrees', cwd])
        return ['/repo', '/repo-feature']
      },
    }

    loadSessionListWorkspace(dependencies, {
      cwd: '/repo',
      setBranch: branch => events.push(['branch', branch]),
      setHasMultipleWorktrees: hasMultiple =>
        events.push(['multiple', hasMultiple]),
    })
    await Promise.resolve()
    await Promise.resolve()

    expect(events).toEqual([
      ['read-branch'],
      ['read-worktrees', '/repo'],
      ['branch', 'main'],
      ['multiple', true],
    ])
  })

  test('reports a single worktree as non-multiple', async () => {
    const events: unknown[] = []

    loadSessionListWorkspace(
      {
        getBranch: async () => 'main',
        getWorktreePaths: async () => ['/repo'],
      },
      {
        cwd: '/repo',
        setBranch: () => {},
        setHasMultipleWorktrees: value => events.push(value),
      },
    )
    await Promise.resolve()
    await Promise.resolve()

    expect(events).toEqual([false])
  })
})
