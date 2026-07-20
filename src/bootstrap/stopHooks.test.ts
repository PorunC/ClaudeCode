import { describe, expect, test } from 'bun:test'
import { createStopHookRuntime } from './stopHooks.js'

describe('Stop Hook composition', () => {
  test('preserves the historical facade signature', async () => {
    const facade = await import('../utils/hooks.js')

    expect(createStopHookRuntime.length).toBe(1)
    expect(facade.executeStopHooks.length).toBe(2)
  })

  test('keeps protocol rules in Application and runtime wiring in Bootstrap', async () => {
    const [applicationSource, bootstrapSource, facadeSource] =
      await Promise.all([
        Bun.file(
          new URL('../application/hooks/executeStopHooks.ts', import.meta.url),
        ).text(),
        Bun.file(new URL('./stopHooks.ts', import.meta.url)).text(),
        Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      ])

    expect(applicationSource).toContain('getLastAssistantMessage')
    expect(applicationSource).toContain('extractTextContent')
    expect(applicationSource).not.toContain('/bootstrap/')
    expect(applicationSource).not.toContain('/infrastructure/')
    expect(applicationSource).not.toContain('/utils/')
    expect(applicationSource).not.toContain('/entrypoints/')
    expect(applicationSource).not.toContain('process.')
    expect(applicationSource).not.toContain('Bun.')

    expect(bootstrapSource).toContain('/application/hooks/executeStopHooks.js')
    expect(bootstrapSource).toContain("'./hookAvailability.js'")
    expect(bootstrapSource).toContain("'./hooksInRepl.js'")
    expect(bootstrapSource).toContain("'../utils/sessionStorage.js'")
    expect(bootstrapSource).toContain('getSessionId')
    expect(bootstrapSource).not.toContain("import('../query.js')")
    expect(bootstrapSource).not.toContain('/hooks/execAgentHook.js')

    expect(facadeSource).toContain("'../bootstrap/stopHooks.js'")
    expect(facadeSource).toContain('createStopHookRuntime(agentHookExecutor)')
    expect(facadeSource).not.toContain('async function* executeHooks(')
    expect(facadeSource).not.toContain('async function* executeStopHooks(')
    expect(facadeSource).not.toContain('getAgentTranscriptPath')
    expect(facadeSource).not.toContain('getLastAssistantMessage')
    expect(facadeSource).not.toContain('StopHookInput')
    expect(facadeSource).not.toContain('SubagentStopHookInput')
  })
})
