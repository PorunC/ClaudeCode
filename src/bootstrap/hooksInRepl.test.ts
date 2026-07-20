import { expect, test } from 'bun:test'
import type { ToolUseContext } from '../Tool.js'
import { executeHooksInRepl } from './hooksInRepl.js'

test('REPL Hook batch composition keeps gates lazy and orchestration layered', async () => {
  expect(executeHooksInRepl.length).toBe(1)
  const previousSimple = process.env.CLAUDE_CODE_SIMPLE
  const contextReads: string[] = []
  const toolUseContext = {
    getAppState() {
      contextReads.push('context')
      throw new Error('simple mode must not read context')
    },
    get agentId() {
      contextReads.push('session')
      throw new Error('simple mode must not read session')
    },
    get options() {
      contextReads.push('tools')
      throw new Error('simple mode must not read tools')
    },
  } as unknown as ToolUseContext

  try {
    process.env.CLAUDE_CODE_SIMPLE = '1'
    const values: unknown[] = []
    for await (const value of executeHooksInRepl({
      hookInput: { hook_event_name: 'TaskCreated' } as never,
      toolUseID: 'tool-1',
      timeoutMs: 100,
      toolUseContext,
      agentHookExecutor: async hook => ({ hook, outcome: 'success' }),
    })) {
      values.push(value)
    }
    expect(values).toEqual([])
    expect(contextReads).toEqual([])
  } finally {
    if (previousSimple === undefined) {
      delete process.env.CLAUDE_CODE_SIMPLE
    } else {
      process.env.CLAUDE_CODE_SIMPLE = previousSimple
    }
  }

  const [
    applicationSource,
    bootstrapSource,
    facadeSource,
    stopBootstrapSource,
  ] =
    await Promise.all([
      Bun.file(
        new URL('../application/hooks/runHooksInRepl.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./hooksInRepl.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      Bun.file(new URL('./stopHooks.ts', import.meta.url)).text(),
    ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('process.env')
  expect(applicationSource).not.toContain('Bun.')
  expect(bootstrapSource).toContain('/application/hooks/runHooksInRepl.js')
  expect(bootstrapSource).toContain("from './hookMatching.js'")
  expect(bootstrapSource).toContain("from './hookRunTelemetry.js'")
  expect(bootstrapSource).toContain("from './hookResultAggregation.js'")
  expect(bootstrapSource).toContain("from './replHookExecution.js'")
  expect(bootstrapSource).toContain('process.env.CLAUDE_CODE_SIMPLE')
  expect(bootstrapSource).toContain("'tengu_repl_hook_finished'")
  expect(bootstrapSource).toContain("'hook_execution_start'")
  expect(stopBootstrapSource).toContain("from './hooksInRepl.js'")
  expect(stopBootstrapSource).toContain('agentHookExecutor')
  expect(facadeSource).toContain('agentHookExecutor')
  expect(facadeSource).not.toContain('tengu_repl_hook_finished')
  expect(facadeSource).not.toContain('hook_execution_start')
  expect(facadeSource).not.toContain('getHookDefinitionsForTelemetry')
  expect(facadeSource).not.toContain('createReplHookResultStreams')
  expect(facadeSource).not.toContain('aggregateMatchedHookResults')
})
