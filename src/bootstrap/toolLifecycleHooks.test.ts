import { describe, expect, test } from 'bun:test'
import {
  createToolExecutionHookRuntime,
  createToolLifecycleHookRuntime,
} from './toolLifecycleHooks.js'

describe('tool lifecycle Hook composition', () => {
  test('preserves every historical Hook facade identity and signature', async () => {
    const facade = await import('../utils/hooks.js')

    expect(createToolLifecycleHookRuntime.length).toBe(1)
    expect(createToolExecutionHookRuntime.length).toBe(1)
    expect(facade.executePreToolHooks.length).toBe(6)
    expect(facade.executePostToolHooks.length).toBe(7)
    expect(facade.executePostToolUseFailureHooks.length).toBe(8)
    expect(facade.executePermissionDeniedHooks.length).toBe(7)
    expect(facade.executePermissionRequestHooks.length).toBe(7)
  })

  test('keeps protocol rules in Application and runtime wiring in Bootstrap', async () => {
    const [applicationSource, bootstrapSource, facadeSource] =
      await Promise.all([
        Bun.file(
          new URL(
            '../application/hooks/executeToolLifecycleHooks.ts',
            import.meta.url,
          ),
        ).text(),
        Bun.file(new URL('./toolLifecycleHooks.ts', import.meta.url)).text(),
        Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      ])

    expect(applicationSource).not.toContain('/bootstrap/')
    expect(applicationSource).not.toContain('/infrastructure/')
    expect(applicationSource).not.toContain('/utils/')
    expect(applicationSource).not.toContain('/entrypoints/')
    expect(applicationSource).not.toContain('process.')
    expect(applicationSource).not.toContain('Bun.')

    expect(bootstrapSource).toContain(
      '/application/hooks/executeToolLifecycleHooks.js',
    )
    expect(bootstrapSource).toContain(
      '/application/ports/toolLifecycleHooks.js',
    )
    expect(bootstrapSource).toContain("'./hooksInRepl.js'")
    expect(bootstrapSource).toContain("'./hookAvailability.js'")
    expect(bootstrapSource).toContain("'./baseHookInput.js'")
    expect(bootstrapSource).toContain("'../types/permissions.js'")
    expect(bootstrapSource).toContain('agentHookExecutor')
    expect(bootstrapSource).not.toContain("import('../query.js')")
    expect(bootstrapSource).not.toContain('/hooks/execAgentHook.js')
    expect(bootstrapSource).not.toContain("'../utils/hooks.js'")
    expect(bootstrapSource).toContain('executePreToolUse(input)')
    expect(bootstrapSource).toContain('executePostToolUse(input)')
    expect(bootstrapSource).toContain('executePostToolUseFailure(input)')
    expect(bootstrapSource).toContain('executePermissionDenied(input)')

    expect(facadeSource).toContain("'../bootstrap/toolLifecycleHooks.js'")
    expect(facadeSource).toContain(
      'createToolLifecycleHookRuntime(agentHookExecutor)',
    )
    expect(facadeSource).not.toContain(
      'export async function* executePreToolHooks',
    )
    expect(facadeSource).not.toContain(
      'export async function* executePostToolHooks',
    )
    expect(facadeSource).not.toContain(
      'export async function* executePostToolUseFailureHooks',
    )
    expect(facadeSource).not.toContain(
      'export async function* executePermissionDeniedHooks',
    )
    expect(facadeSource).not.toContain(
      'export async function* executePermissionRequestHooks',
    )
    expect(facadeSource).not.toContain('PermissionRequestHookInput')
    expect(facadeSource).not.toContain('PermissionUpdate')
  })
})
