import { describe, expect, test } from 'bun:test'
import { createUserPromptSubmitHookRuntime } from './userPromptSubmitHooks.js'

describe('UserPromptSubmit Hook composition', () => {
  test('preserves the historical facade signature', async () => {
    const facade = await import('../utils/hooks.js')

    expect(createUserPromptSubmitHookRuntime.length).toBe(1)
    expect(facade.executeUserPromptSubmitHooks.length).toBe(4)
  })

  test('keeps protocol rules in Application and runtime wiring in Bootstrap', async () => {
    const [applicationSource, bootstrapSource, facadeSource] =
      await Promise.all([
        Bun.file(
          new URL(
            '../application/hooks/executeUserPromptSubmitHooks.ts',
            import.meta.url,
          ),
        ).text(),
        Bun.file(new URL('./userPromptSubmitHooks.ts', import.meta.url)).text(),
        Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      ])

    expect(applicationSource).not.toContain('/bootstrap/')
    expect(applicationSource).not.toContain('/infrastructure/')
    expect(applicationSource).not.toContain('/utils/')
    expect(applicationSource).not.toContain('/entrypoints/')
    expect(applicationSource).not.toContain('process.')
    expect(applicationSource).not.toContain('Bun.')

    expect(bootstrapSource).toContain(
      '/application/hooks/executeUserPromptSubmitHooks.js',
    )
    expect(bootstrapSource).toContain("'./hookAvailability.js'")
    expect(bootstrapSource).toContain("'./hooksInRepl.js'")
    expect(bootstrapSource).toContain('getAppState')
    expect(bootstrapSource).toContain('getSessionId')
    expect(bootstrapSource).not.toContain("import('../query.js')")
    expect(bootstrapSource).not.toContain('/hooks/execAgentHook.js')

    expect(facadeSource).toContain("'../bootstrap/userPromptSubmitHooks.js'")
    expect(facadeSource).toContain(
      'createUserPromptSubmitHookRuntime(agentHookExecutor)',
    )
    expect(facadeSource).not.toContain(
      'export async function* executeUserPromptSubmitHooks',
    )
    expect(facadeSource).not.toContain('UserPromptSubmitHookInput')
  })
})
