import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { WorktreeHookRuntime } from '../application/ports/worktreeHooks.js'
import {
  createAgentWorktree,
  removeAgentWorktree,
} from './worktree.js'

describe('worktree hook composition', () => {
  test('preserves the public agent worktree facade signatures', () => {
    expect(createAgentWorktree.name).toBe('createAgentWorktree')
    expect(createAgentWorktree.length).toBe(2)
    expect(removeAgentWorktree.name).toBe('removeAgentWorktree')
    expect(removeAgentWorktree.length).toBe(5)
  })

  test('uses an injected hook backend for agent worktree creation and removal', async () => {
    const calls: string[] = []
    const runtime: WorktreeHookRuntime = {
      hasWorktreeCreateHook() {
        calls.push('has-create')
        return true
      },
      async executeWorktreeCreateHook(name) {
        calls.push(`create:${name}`)
        return { worktreePath: `/hook/${name}` }
      },
      async executeWorktreeRemoveHook(worktreePath) {
        calls.push(`remove:${worktreePath}`)
        return true
      },
    }

    const created = await createAgentWorktree('demo', runtime)
    const removed = await removeAgentWorktree(
      created.worktreePath,
      undefined,
      undefined,
      true,
      runtime,
    )

    expect(created).toEqual({
      worktreePath: '/hook/demo',
      hookBased: true,
    })
    expect(removed).toBe(true)
    expect(calls).toEqual([
      'has-create',
      'create:demo',
      'remove:/hook/demo',
    ])
  })

  test('keeps the worktree implementation independent from static hook imports', () => {
    const source = readFileSync(new URL('./worktree.ts', import.meta.url), 'utf8')
    const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

    expect(
      imports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './hooks.js',
      ),
    ).toBe(false)
    expect(
      imports.some(
        imported =>
          imported.kind === 'require-call' &&
          imported.path === '../bootstrap/worktreeHooks.js',
      ),
    ).toBe(true)
  })

  test('binds the production runtime to the established hook functions', async () => {
    const hooks = await import('./hooks.js')

    expect(hooks.worktreeHookRuntime.hasWorktreeCreateHook).toBe(
      hooks.hasWorktreeCreateHook,
    )
    expect(hooks.worktreeHookRuntime.executeWorktreeCreateHook).toBe(
      hooks.executeWorktreeCreateHook,
    )
    expect(hooks.worktreeHookRuntime.executeWorktreeRemoveHook).toBe(
      hooks.executeWorktreeRemoveHook,
    )
  })
})
