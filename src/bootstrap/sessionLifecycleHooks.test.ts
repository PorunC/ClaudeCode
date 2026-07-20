import { describe, expect, test } from 'bun:test'
import {
  executeSessionStartHooks,
  executeSetupHooks,
  processSessionStartHooks,
  processSetupHooks,
  takeInitialUserMessage,
} from './sessionLifecycleHooks.js'

describe('session lifecycle hook composition', () => {
  test('preserves every historical session start facade identity', async () => {
    const legacy = await import('../utils/sessionStart.js')
    const hookFacade = await import('../utils/hooks.js')

    expect(legacy.processSessionStartHooks).toBe(
      processSessionStartHooks,
    )
    expect(legacy.processSetupHooks).toBe(processSetupHooks)
    expect(legacy.takeInitialUserMessage).toBe(
      takeInitialUserMessage,
    )
    expect(hookFacade.executeSessionStartHooks).toBe(
      executeSessionStartHooks,
    )
    expect(hookFacade.executeSetupHooks).toBe(executeSetupHooks)
    expect(executeSessionStartHooks.length).toBe(5)
    expect(executeSetupHooks.length).toBe(2)
  })

  test('composes protocol execution without the Hook facade edge', async () => {
    const [applicationSource, bootstrapSource, hookFacadeSource] =
      await Promise.all([
        Bun.file(
          new URL(
            '../application/hooks/executeSessionLifecycleHooks.ts',
            import.meta.url,
          ),
        ).text(),
        Bun.file(new URL('./sessionLifecycleHooks.ts', import.meta.url)).text(),
        Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      ])

    expect(applicationSource).not.toContain('/bootstrap/')
    expect(applicationSource).not.toContain('/infrastructure/')
    expect(applicationSource).not.toContain('/utils/')
    expect(applicationSource).not.toContain('/entrypoints/')
    expect(applicationSource).not.toContain('process.')
    expect(applicationSource).not.toContain('Bun.')

    expect(bootstrapSource).toContain(
      '/application/hooks/executeSessionLifecycleHooks.js',
    )
    expect(bootstrapSource).toContain("from './hooksInRepl.js'")
    expect(bootstrapSource).toContain("from './agentHookExecutor.js'")
    expect(bootstrapSource).toContain(
      "import('../query/agentHookQuery.js')",
    )
    expect(bootstrapSource).not.toContain("import('../query.js')")
    expect(bootstrapSource).toContain(
      "import('../utils/hooks/execAgentHook.js')",
    )
    expect(bootstrapSource).not.toContain("from '../utils/hooks.js'")

    expect(hookFacadeSource).toContain(
      "from '../bootstrap/sessionLifecycleHooks.js'",
    )
    expect(hookFacadeSource).not.toContain(
      'export async function* executeSessionStartHooks(',
    )
    expect(hookFacadeSource).not.toContain(
      'export async function* executeSetupHooks(',
    )
    expect(hookFacadeSource).not.toContain('SessionStartHookInput')
    expect(hookFacadeSource).not.toContain('SetupHookInput')
  })
})
