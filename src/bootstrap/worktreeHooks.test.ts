import { expect, test } from 'bun:test'
import {
  executeWorktreeCreateHook,
  executeWorktreeRemoveHook,
  hasWorktreeCreateHook,
  worktreeHookRuntime,
} from './worktreeHooks.js'

test('worktree hook facade preserves signatures and production composition', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.hasWorktreeCreateHook).toBe(hasWorktreeCreateHook)
  expect(compatibility.executeWorktreeCreateHook).toBe(
    executeWorktreeCreateHook,
  )
  expect(compatibility.executeWorktreeRemoveHook).toBe(
    executeWorktreeRemoveHook,
  )
  expect(compatibility.worktreeHookRuntime).toBe(worktreeHookRuntime)
  expect(hasWorktreeCreateHook.length).toBe(0)
  expect(executeWorktreeCreateHook.length).toBe(1)
  expect(executeWorktreeRemoveHook.length).toBe(1)
  expect(worktreeHookRuntime.hasWorktreeCreateHook).toBe(
    hasWorktreeCreateHook,
  )
  expect(worktreeHookRuntime.executeWorktreeCreateHook).toBe(
    executeWorktreeCreateHook,
  )
  expect(worktreeHookRuntime.executeWorktreeRemoveHook).toBe(
    executeWorktreeRemoveHook,
  )

  const [applicationSource, domainSource, bootstrapSource, facadeSource] =
    await Promise.all([
      Bun.file(
        new URL('../application/hooks/runWorktreeHooks.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../domain/hooks/worktreeHookPolicy.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./worktreeHooks.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    ])

  expect(domainSource).not.toContain('/application/')
  expect(domainSource).not.toContain('/bootstrap/')
  expect(domainSource).not.toContain('/infrastructure/')
  expect(domainSource).not.toContain('/utils/')
  expect(domainSource).not.toContain('process.')
  expect(domainSource).not.toContain('Bun.')

  expect(applicationSource).toContain('/domain/hooks/worktreeHookPolicy.js')
  expect(applicationSource).toContain("from '../ports/worktreeHooks.js'")
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain(
    '/application/hooks/runWorktreeHooks.js',
  )
  expect(bootstrapSource).toContain("from './baseHookInput.js'")
  expect(bootstrapSource).toContain("from './hooksOutsideRepl.js'")
  expect(bootstrapSource).toContain("from './state.js'")
  expect(bootstrapSource).toContain('getHooksConfigFromSnapshot')
  expect(bootstrapSource).toContain('shouldAllowManagedHooksOnly')
  expect(bootstrapSource).toContain(
    'executionTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS',
  )
  expect(bootstrapSource).toContain('log: logForDebugging')

  expect(facadeSource).toContain("from '../bootstrap/worktreeHooks.js'")
  expect(facadeSource).not.toContain('export function hasWorktreeCreateHook(')
  expect(facadeSource).not.toContain(
    'export async function executeWorktreeCreateHook(',
  )
  expect(facadeSource).not.toContain(
    'export async function executeWorktreeRemoveHook(',
  )
  expect(facadeSource).not.toContain('shouldAllowManagedHooksOnly')
  expect(facadeSource).not.toContain('WorktreeHookRuntime')
})
