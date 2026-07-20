import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { StaleAgentWorktreeCleanupDependencies } from '../application/worktree/staleAgentWorktreeCleanup.js'
import { composeStaleAgentWorktreeCleanup } from './staleAgentWorktreeCleanup.js'

describe('stale agent worktree cleanup Bootstrap composition', () => {
  test('binds the Application cleanup operation to supplied dependencies', async () => {
    const events: unknown[] = []
    const dependencies: StaleAgentWorktreeCleanupDependencies = {
      findCanonicalGitRoot: () => '/repo',
      listWorktreeSlugs: async () => ['agent-a0123def'],
      getCurrentWorktreePath: () => undefined,
      getWorktreePath: (_root, slug) => `/worktrees/${slug}`,
      getMtimeMs: async () => 100,
      isSafeToRemove: async () => true,
      removeWorktree: async input => {
        events.push(['remove', input])
        return true
      },
      pruneWorktrees: async root => events.push(['prune', root]),
      reportRemoved: count => events.push(['report', count]),
    }
    const useCase = composeStaleAgentWorktreeCleanup(dependencies)

    await expect(useCase.cleanup(new Date(1000))).resolves.toBe(1)
    expect(events).toEqual([
      [
        'remove',
        {
          gitRoot: '/repo',
          slug: 'agent-a0123def',
          worktreePath: '/worktrees/agent-a0123def',
        },
      ],
      ['prune', '/repo'],
      ['report', 1],
    ])
  })

  test('owns background cleanup composition without loading hooks', () => {
    const cleanupSource = readFileSync(
      new URL('../utils/cleanup.ts', import.meta.url),
      'utf8',
    )
    const cleanupImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      cleanupSource,
    )
    expect(
      cleanupImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../bootstrap/staleAgentWorktreeCleanup.js',
      ),
    ).toBe(true)
    expect(
      cleanupImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './worktree.js',
      ),
    ).toBe(false)

    const bootstrapSource = readFileSync(
      new URL('./staleAgentWorktreeCleanup.ts', import.meta.url),
      'utf8',
    )
    const bootstrapImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      bootstrapSource,
    )
    expect(
      bootstrapImports.some(imported => imported.path.includes('hooks')),
    ).toBe(false)
  })
})
