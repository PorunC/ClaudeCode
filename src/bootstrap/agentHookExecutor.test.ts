import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type {
  AgentHookExecutor,
  AgentHookQuery,
} from '../application/ports/agentHook.js'
import type { ToolUseContext } from '../Tool.js'
import * as agentHookFacade from '../utils/hooks/execAgentHook.js'
import { createAgentHookExecutor as createAgentHookExecutorCore } from '../utils/hooks/execAgentHookCore.js'
import { createProductionAgentHookExecutor } from './agentHookExecutor.js'

describe('agent hook executor composition', () => {
  test('loads the query and implementation lazily and forwards both', async () => {
    let queryLoads = 0
    let implementationLoads = 0
    let receivedQuery: AgentHookQuery | undefined
    let receivedArgs: Parameters<AgentHookExecutor> | undefined

    const query = (() => (async function* () {})()) as AgentHookQuery
    const expected = {
      outcome: 'cancelled' as const,
      hook: { type: 'agent' as const, prompt: 'verify' },
    }
    const args = [
      expected.hook,
      'Stop',
      'Stop',
      '{}',
      new AbortController().signal,
      {} as Parameters<AgentHookExecutor>[5],
      undefined,
      [],
      undefined,
    ] as Parameters<AgentHookExecutor>

    const executor = createProductionAgentHookExecutor(
      async () => {
        queryLoads += 1
        return { query }
      },
      async () => {
        implementationLoads += 1
        return {
          createAgentHookExecutor: (loadedQuery: AgentHookQuery) => {
            receivedQuery = loadedQuery
            return async (...loadedArgs) => {
              receivedArgs = loadedArgs
              return expected
            }
          },
        }
      },
    )

    expect(queryLoads).toBe(0)
    expect(implementationLoads).toBe(0)
    expect(await executor(...args)).toBe(expected)
    expect(queryLoads).toBe(1)
    expect(implementationLoads).toBe(1)
    expect(receivedQuery).toBe(query)
    expect(receivedArgs).toEqual(args)

    await executor(...args)
    expect(queryLoads).toBe(1)
    expect(implementationLoads).toBe(1)
  })

  test('injects tool permission handling into the agent-hook core', async () => {
    const canUseTool = async () => ({ behavior: 'deny' as const })
    let receivedCanUseTool: unknown
    const query: AgentHookQuery<ToolUseContext> = async function* (params) {
      receivedCanUseTool = params.canUseTool
    }
    let appState = {
      sessionHooks: new Map(),
    }
    const context = {
      abortController: new AbortController(),
      options: { tools: [] },
      setAppState(updater: (state: typeof appState) => typeof appState) {
        appState = updater(appState)
      },
      setResponseLength() {},
    } as unknown as ToolUseContext
    const executor = createAgentHookExecutorCore(query, canUseTool)

    const result = await executor(
      { type: 'agent', prompt: 'verify' },
      'Stop',
      'Stop',
      '{}',
      new AbortController().signal,
      context,
      undefined,
      [],
      undefined,
    )

    expect(receivedCanUseTool).toBe(canUseTool)
    expect(result.outcome).toBe('cancelled')
    expect(createAgentHookExecutorCore.length).toBe(2)
    expect(agentHookFacade.createAgentHookExecutor.length).toBe(1)
    expect(agentHookFacade.execAgentHook.length).toBe(9)
  })

  test('keeps the hook facade free of a static executor-to-query edge', () => {
    const hooksSource = readFileSync(
      new URL('../utils/hooks.ts', import.meta.url),
      'utf8',
    )
    const executorFacadeSource = readFileSync(
      new URL('../utils/hooks/execAgentHook.ts', import.meta.url),
      'utf8',
    )
    const executorCoreSource = readFileSync(
      new URL('../utils/hooks/execAgentHookCore.ts', import.meta.url),
      'utf8',
    )
    const compositionSource = readFileSync(
      new URL('./agentHookExecutor.ts', import.meta.url),
      'utf8',
    )
    const hooksImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      hooksSource,
    )
    const executorFacadeImports = new Bun.Transpiler({
      loader: 'ts',
    }).scanImports(executorFacadeSource)
    const executorCoreImports = new Bun.Transpiler({
      loader: 'ts',
    }).scanImports(executorCoreSource)
    const compositionImports = new Bun.Transpiler({
      loader: 'ts',
    }).scanImports(compositionSource)

    expect(
      hooksImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './hooks/execAgentHook.js',
      ),
    ).toBe(false)
    expect(
      executorFacadeImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === '../../query/agentHookQuery.js',
      ),
    ).toBe(true)
    expect(
      executorFacadeImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === '../../bootstrap/permissionRequestHooks.js',
      ),
    ).toBe(true)
    expect(
      executorCoreImports.some(
        imported =>
          imported.path === '../../query/agentHookQuery.js' ||
          imported.path === '../../bootstrap/permissionRequestHooks.js',
      ),
    ).toBe(false)
    expect(
      executorCoreImports.some(imported => imported.path === '../../tools.js'),
    ).toBe(false)
    expect(
      executorCoreImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../../constants/tools.js',
      ),
    ).toBe(true)
    expect(
      compositionImports.some(
        imported =>
          imported.kind !== 'import-statement' &&
          (imported.path === '../query.js' ||
            imported.path === '../utils/hooks/execAgentHook.js'),
      ),
    ).toBe(false)
  })
})
