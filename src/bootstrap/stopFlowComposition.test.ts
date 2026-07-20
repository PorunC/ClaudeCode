import { expect, test } from 'bun:test'
import type { StopFlowStopHookInput } from '../application/ports/stopFlowHooks.js'
import { createStopHookHandler } from '../query/stopHooks.js'
import type { ToolUseContext } from '../Tool.js'
import type { AgentId } from '../types/ids.js'
import type { Message } from '../types/message.js'
import { asSystemPrompt } from '../utils/systemPromptType.js'

async function* noResults(): AsyncGenerator<never> {}

test('Stop flow composes Hook executors at the query Bootstrap boundary', async () => {
  const runtime = {
    async *executeStopHooks() {},
    async *executeTaskCompletedHooks() {},
    async *executeTeammateIdleHooks() {},
  } as Parameters<typeof createStopHookHandler>[0]
  expect(createStopHookHandler.length).toBe(1)
  expect(createStopHookHandler(runtime).length).toBe(8)

  const [
    portSource,
    bootstrapSource,
    stopBootstrapSource,
    facadeSource,
    stopFlowSource,
    queryFacadeSource,
    queryRuntimeSource,
  ] = await Promise.all([
    Bun.file(
      new URL(
        '../application/ports/stopFlowHooks.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./queryDeps.ts', import.meta.url)).text(),
    Bun.file(new URL('./stopHooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../query/deps.ts', import.meta.url)).text(),
    Bun.file(new URL('../query/stopHooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../query.ts', import.meta.url)).text(),
    Bun.file(new URL('../queryRuntime.ts', import.meta.url)).text(),
  ])

  expect(portSource).not.toContain('/bootstrap/')
  expect(portSource).not.toContain('/infrastructure/')
  expect(portSource).not.toContain('/presentation/')
  expect(portSource).not.toContain('/utils/')
  expect(portSource).not.toContain('process.')
  expect(portSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain("import('./stopHooks.js')")
  expect(bootstrapSource).toContain("import('./agentHookExecutor.js')")
  expect(bootstrapSource).toContain("import('../query/stopHooks.js')")
  expect(bootstrapSource).toContain(
    "import('../query/agentHookQuery.js')",
  )
  expect(bootstrapSource).not.toContain("import('../query.js')")
  expect(bootstrapSource).toContain(
    "import('../utils/hooks/execAgentHook.js')",
  )
  expect(bootstrapSource).toContain('productionStopFlowPromise')
  expect(stopBootstrapSource).toContain(
    '/application/ports/stopFlowHooks.js',
  )
  expect(stopBootstrapSource).toContain(
    "from './collaborationLifecycleHooks.js'",
  )
  expect(stopBootstrapSource).toContain('Object.freeze({')
  expect(stopBootstrapSource).not.toContain("import('../query.js')")
  expect(stopBootstrapSource).not.toContain('/hooks/execAgentHook.js')

  expect(facadeSource).toContain("from '../bootstrap/queryDeps.js'")
  expect(facadeSource).not.toContain('/utils/')
  expect(stopFlowSource).toContain('/application/ports/stopFlowHooks.js')
  expect(stopFlowSource).toContain('hookRuntime.executeStopHooks({')
  expect(stopFlowSource).toContain(
    'hookRuntime.executeTaskCompletedHooks({',
  )
  expect(stopFlowSource).toContain(
    'hookRuntime.executeTeammateIdleHooks({',
  )
  expect(stopFlowSource).not.toContain("from '../utils/hooks.js'")
  const bootstrapQueryDepsPath = './bootstrap/' + 'queryDeps.js'
  const compatibilityQueryDepsPath = './query/' + 'deps.js'
  expect(queryFacadeSource).toContain(bootstrapQueryDepsPath)
  expect(queryFacadeSource).not.toContain(compatibilityQueryDepsPath)
  expect(queryRuntimeSource).not.toContain(bootstrapQueryDepsPath)
  expect(queryRuntimeSource).not.toContain(compatibilityQueryDepsPath)
})

test('Stop flow forwards the complete request through its injected runtime', async () => {
  const previousSimple = process.env.CLAUDE_CODE_SIMPLE
  process.env.CLAUDE_CODE_SIMPLE = '1'
  const abortController = new AbortController()
  const toolUseContext = {
    abortController,
    agentType: 'Explore',
    getAppState: () => ({
      toolPermissionContext: { mode: 'default' },
    }),
  } as unknown as ToolUseContext
  let received:
    | StopFlowStopHookInput<ToolUseContext, AgentId, Message>
    | undefined
  const runtime: Parameters<typeof createStopHookHandler>[0] = {
    executeStopHooks(input) {
      received = input
      return noResults()
    },
    executeTaskCompletedHooks: noResults,
    executeTeammateIdleHooks: noResults,
  }

  try {
    const result = createStopHookHandler(runtime)(
      [],
      [],
      asSystemPrompt([]),
      {},
      {},
      toolUseContext,
      'unit_test',
      true,
    )

    expect(await result.next()).toEqual({
      value: { blockingErrors: [], preventContinuation: false },
      done: true,
    })
    expect(received).toEqual({
      permissionMode: 'default',
      signal: abortController.signal,
      stopHookActive: true,
      subagentId: undefined,
      toolUseContext,
      messages: [],
      agentType: 'Explore',
    })
  } finally {
    if (previousSimple === undefined) {
      delete process.env.CLAUDE_CODE_SIMPLE
    } else {
      process.env.CLAUDE_CODE_SIMPLE = previousSimple
    }
  }
})
