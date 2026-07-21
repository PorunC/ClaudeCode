import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { WorktreeHookRuntime } from '../application/ports/worktreeHooks.js'
import { composeAgentWorktreeLifecycle } from './agentWorktree.js'

function createHookRuntime(events: unknown[]): WorktreeHookRuntime {
  return {
    hasWorktreeCreateHook: () => {
      events.push(['has-create'])
      return true
    },
    executeWorktreeCreateHook: async slug => {
      events.push(['create', slug])
      return { worktreePath: `/hook/${slug}` }
    },
    executeWorktreeRemoveHook: async path => {
      events.push(['remove', path])
      return true
    },
  }
}

describe('agent worktree Bootstrap composition', () => {
  test('binds create and remove operations to the supplied hook runtime', async () => {
    const events: unknown[] = []
    const lifecycle = composeAgentWorktreeLifecycle(
      createHookRuntime(events),
    )

    await expect(lifecycle.create('agent-a0123def')).resolves.toEqual({
      worktreePath: '/hook/agent-a0123def',
      hookBased: true,
    })
    await expect(
      lifecycle.remove({
        worktreePath: '/hook/agent-a0123def',
        hookBased: true,
      }),
    ).resolves.toBe(true)
    expect(events).toEqual([
      ['has-create'],
      ['create', 'agent-a0123def'],
      ['remove', '/hook/agent-a0123def'],
    ])
  })

  test('owns production composition for Bridge and AgentTool', () => {
    const bridgeSource = readFileSync(
      new URL('../bridge/bridgeMain.ts', import.meta.url),
      'utf8',
    )
    const bridgeImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      bridgeSource,
    )
    expect(
      bridgeImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../bootstrap/agentWorktree.js',
      ),
    ).toBe(true)
    expect(
      bridgeImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../utils/worktree.js',
      ),
    ).toBe(false)

    const agentToolSource = readFileSync(
      new URL('../tools/AgentTool/implementation.tsx', import.meta.url),
      'utf8',
    )
    const agentToolImports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(
      agentToolSource,
    )
    for (const expectedPath of [
      '../../bootstrap/agentWorktree.js',
      '../../bootstrap/agentWorktreeCleanup.js',
      '../../bootstrap/worktreeHooks.js',
    ]) {
      expect(
        agentToolImports.some(
          imported =>
            imported.kind === 'import-statement' &&
            imported.path === expectedPath,
        ),
      ).toBe(true)
    }
    expect(
      agentToolImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../../utils/worktree.js',
      ),
    ).toBe(false)
    expect(agentToolSource).toContain('agentWorktreeLifecycle.create(')
    expect(agentToolSource).toContain('composeAgentWorktreeCleanup(')
    expect(agentToolSource).not.toContain('agentWorktreeLifecycle.remove({')
    expect(agentToolSource).not.toContain('agentWorktreeLifecycle.hasChanges(')
    expect(agentToolSource).not.toContain('writeAgentMetadata(')
    expect(agentToolSource).not.toContain('createAgentWorktree(')
    expect(agentToolSource).not.toContain('removeAgentWorktree(')

    const cleanupSource = readFileSync(
      new URL('./agentWorktreeCleanup.ts', import.meta.url),
      'utf8',
    )
    expect(cleanupSource).toContain(
      "from '../application/agents/cleanupAgentWorktree.js'",
    )
    expect(cleanupSource).toContain("from '../utils/sessionStorage.js'")
    expect(cleanupSource).toContain('createAgentWorktreeCleanup(')

    const bootstrapSource = readFileSync(
      new URL('./agentWorktree.ts', import.meta.url),
      'utf8',
    )
    const bootstrapImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      bootstrapSource,
    )
    expect(
      bootstrapImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../utils/hooks.js',
      ),
    ).toBe(false)
  })
})
