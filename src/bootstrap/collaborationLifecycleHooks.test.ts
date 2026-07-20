import { describe, expect, test } from 'bun:test'
import {
  createCollaborationExecutionHookRuntime,
  createCollaborationLifecycleHookRuntime,
} from './collaborationLifecycleHooks.js'

describe('collaboration lifecycle Hook composition', () => {
  test('preserves every historical facade signature', async () => {
    const facade = await import('../utils/hooks.js')

    expect(createCollaborationLifecycleHookRuntime.length).toBe(1)
    expect(createCollaborationExecutionHookRuntime.length).toBe(1)
    expect(facade.executeTeammateIdleHooks.length).toBe(4)
    expect(facade.executeTaskCreatedHooks.length).toBe(7)
    expect(facade.executeTaskCompletedHooks.length).toBe(7)
    expect(facade.executeSubagentStartHooks.length).toBe(3)
  })

  test('keeps protocol rules in Application and runtime wiring in Bootstrap', async () => {
    const [applicationSource, bootstrapSource, facadeSource] =
      await Promise.all([
        Bun.file(
          new URL(
            '../application/hooks/executeCollaborationLifecycleHooks.ts',
            import.meta.url,
          ),
        ).text(),
        Bun.file(
          new URL('./collaborationLifecycleHooks.ts', import.meta.url),
        ).text(),
        Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      ])

    expect(applicationSource).not.toContain('/bootstrap/')
    expect(applicationSource).not.toContain('/infrastructure/')
    expect(applicationSource).not.toContain('/utils/')
    expect(applicationSource).not.toContain('/entrypoints/')
    expect(applicationSource).not.toContain('process.')
    expect(applicationSource).not.toContain('Bun.')

    expect(bootstrapSource).toContain(
      '/application/hooks/executeCollaborationLifecycleHooks.js',
    )
    expect(bootstrapSource).toContain(
      '/application/ports/collaborationLifecycleHooks.js',
    )
    expect(bootstrapSource).toContain("'./hooksInRepl.js'")
    expect(bootstrapSource).toContain("'./baseHookInput.js'")
    expect(bootstrapSource).toContain('agentHookExecutor')
    expect(bootstrapSource).not.toContain("import('../query.js')")
    expect(bootstrapSource).not.toContain('/hooks/execAgentHook.js')
    expect(bootstrapSource).not.toContain("'../utils/hooks.js'")
    expect(bootstrapSource).toContain('executeTaskCreated(input)')
    expect(bootstrapSource).toContain('executeTaskCompleted(input)')
    expect(bootstrapSource).toContain('executeSubagentStart(input)')

    expect(facadeSource).toContain(
      "'../bootstrap/collaborationLifecycleHooks.js'",
    )
    expect(facadeSource).toContain(
      'createCollaborationLifecycleHookRuntime(agentHookExecutor)',
    )
    for (const functionName of [
      'executeTeammateIdleHooks',
      'executeTaskCreatedHooks',
      'executeTaskCompletedHooks',
      'executeSubagentStartHooks',
    ]) {
      expect(facadeSource).not.toContain(
        `export async function* ${functionName}`,
      )
    }
    for (const inputType of [
      'TeammateIdleHookInput',
      'TaskCreatedHookInput',
      'TaskCompletedHookInput',
      'SubagentStartHookInput',
    ]) {
      expect(facadeSource).not.toContain(inputType)
    }
  })
})
