import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  requireQueryDeps,
  resolveQueryDeps,
  type QueryDeps,
  type StopHookCall,
} from '../application/ports/queryDeps.js'
import {
  createLazyStopHookHandler,
  productionDeps,
} from './deps.js'
import {
  createLazyStopHookHandler as createLazyStopHookHandlerOwner,
  createLazyToolLifecycleHookRuntime,
  productionDeps as productionDepsOwner,
} from '../bootstrap/queryDeps.js'
import type { ToolLifecycleHookRuntime } from '../application/ports/toolLifecycleHooks.js'
import { collaborationLifecycleHookRuntime } from '../bootstrap/collaborationHookRuntime.js'

describe('query dependency composition', () => {
  test('preserves the query dependency compatibility facade', () => {
    expect(createLazyStopHookHandler).toBe(createLazyStopHookHandlerOwner)
    expect(productionDeps).toBe(productionDepsOwner)
  })

  test('uses injected dependencies without loading production composition', () => {
    const injected = {} as QueryDeps
    let productionLoads = 0

    const result = resolveQueryDeps(injected, () => {
      productionLoads += 1
      return {} as QueryDeps
    })

    expect(result).toBe(injected)
    expect(productionLoads).toBe(0)
  })

  test('loads production composition when dependencies are not injected', () => {
    const production = {} as QueryDeps
    let productionLoads = 0

    const result = resolveQueryDeps(undefined, () => {
      productionLoads += 1
      return production
    })

    expect(result).toBe(production)
    expect(productionLoads).toBe(1)
  })

  test('loads and delegates stop hooks only when the query consumes them', async () => {
    const args: Parameters<StopHookCall> = [
      ['message'],
      ['assistant'],
      'system prompt',
      { user: 'context' },
      { system: 'context' },
      { tool: 'context' },
      'sdk',
      true,
    ]
    let loadCount = 0
    let receivedArgs: Parameters<StopHookCall> | undefined
    const implementation: StopHookCall = async function* (...received) {
      receivedArgs = received
      yield 'progress'
      return {
        blockingErrors: ['blocking error'],
        preventContinuation: false,
      }
    }
    const handler = createLazyStopHookHandler(async () => {
      loadCount += 1
      return { handleStopHooks: implementation }
    })

    const result = handler(...args)

    expect(loadCount).toBe(0)
    expect(await result.next()).toEqual({ value: 'progress', done: false })
    expect(loadCount).toBe(1)
    expect(receivedArgs).toEqual(args)
    expect(await result.next()).toEqual({
      value: {
        blockingErrors: ['blocking error'],
        preventContinuation: false,
      },
      done: true,
    })
  })

  test('installs the stop-hook adapter in the production runtime', () => {
    expect(typeof productionDeps().handleStopHooks).toBe('function')
  })

  test('installs nested query execution in the production runtime', async () => {
    expect(typeof productionDeps().runNestedQuery).toBe('function')

    const compatibility = await import('../queryRuntime.js')
    expect(compatibility.requireQueryDeps).toBe(requireQueryDeps)
  })

  test('loads and delegates tool lifecycle hooks only when consumed', async () => {
    const received: Array<{ method: string; input: unknown }> = []
    const implementation: ToolLifecycleHookRuntime<
      { context: true },
      (request: unknown) => Promise<unknown>,
      string
    > = {
      async *executePreToolUse(input) {
        received.push({ method: 'pre', input })
        yield 'pre-result'
      },
      async *executePostToolUse(input) {
        received.push({ method: 'post', input })
        yield 'post-result'
      },
      async *executePostToolUseFailure(input) {
        received.push({ method: 'failure', input })
        yield 'failure-result'
      },
      async *executePermissionDenied(input) {
        received.push({ method: 'denied', input })
        yield 'denied-result'
      },
    }
    let loadCount = 0
    const runtime = createLazyToolLifecycleHookRuntime(async () => {
      loadCount += 1
      return { toolLifecycleHooks: implementation }
    })
    const signal = new AbortController().signal
    const context = { context: true as const }
    const preInput = {
      toolName: 'Bash',
      toolUseID: 'tool-1',
      toolInput: { command: 'pwd' },
      toolUseContext: context,
      permissionMode: 'default',
      signal,
      requestPrompt: undefined,
      toolInputSummary: 'pwd',
    }
    const preStream = runtime.executePreToolUse(preInput)
    const postInput = {
      toolName: 'Bash',
      toolUseID: 'tool-1',
      toolInput: { command: 'pwd' },
      toolOutput: 'output',
      toolUseContext: context,
      permissionMode: 'default',
      signal,
    }
    const failureInput = {
      toolName: 'Bash',
      toolUseID: 'tool-1',
      toolInput: { command: 'pwd' },
      error: 'failed',
      isInterrupt: false,
      toolUseContext: context,
      permissionMode: 'default',
      signal,
    }
    const deniedInput = {
      toolName: 'Bash',
      toolUseID: 'tool-1',
      toolInput: { command: 'pwd' },
      reason: 'denied',
      toolUseContext: context,
      permissionMode: 'default',
      signal,
    }

    expect(loadCount).toBe(0)

    const collect = async (stream: AsyncIterable<string>) => {
      const values: string[] = []
      for await (const value of stream) values.push(value)
      return values
    }

    expect(await collect(preStream)).toEqual(['pre-result'])
    expect(
      await collect(runtime.executePostToolUse(postInput)),
    ).toEqual(['post-result'])
    expect(
      await collect(runtime.executePostToolUseFailure(failureInput)),
    ).toEqual(['failure-result'])
    expect(
      await collect(runtime.executePermissionDenied(deniedInput)),
    ).toEqual(['denied-result'])

    expect(loadCount).toBe(4)
    expect(received).toEqual([
      { method: 'pre', input: preInput },
      { method: 'post', input: postInput },
      { method: 'failure', input: failureInput },
      { method: 'denied', input: deniedInput },
    ])
  })

  test('installs the tool lifecycle adapter in the production runtime', () => {
    expect(productionDeps().toolLifecycleHooks).toMatchObject({
      executePreToolUse: expect.any(Function),
      executePostToolUse: expect.any(Function),
      executePostToolUseFailure: expect.any(Function),
      executePermissionDenied: expect.any(Function),
    })
  })

  test('installs the collaboration lifecycle adapter in the production runtime', () => {
    expect(productionDeps().collaborationLifecycleHooks).toBe(
      collaborationLifecycleHookRuntime,
    )
  })

  test('resolves deprecated tool aliases in the production runtime', () => {
    const fallbackTool = productionDeps().resolveFallbackTool('KillShell')

    expect(fallbackTool?.name).toBe('TaskStop')
    expect(fallbackTool?.aliases).toContain('KillShell')
  })

  test('keeps production composition in the query facade', () => {
    const facadeSource = readFileSync(new URL('../query.ts', import.meta.url), 'utf8')
    const runtimeSource = readFileSync(
      new URL('../queryRuntime.ts', import.meta.url),
      'utf8',
    )
    const facadeImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      facadeSource,
    )
    const runtimeImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      runtimeSource,
    )

    expect(
      runtimeImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './query/stopHooks.js',
      ),
    ).toBe(false)
    expect(
      runtimeImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './bootstrap/queryDeps.js',
      ),
    ).toBe(false)
    expect(
      runtimeImports.some(
        imported =>
          imported.kind === 'require-call' &&
          imported.path === './bootstrap/queryDeps.js',
      ),
    ).toBe(false)
    expect(
      facadeImports.some(
        imported =>
          imported.kind === 'require-call' &&
          imported.path === './bootstrap/queryDeps.js',
      ),
    ).toBe(true)
    expect(runtimeSource).toContain('deps: QueryDeps')
    expect(runtimeSource).toContain('queryDeps: deps')

    const depsSource = readFileSync(
      new URL('../bootstrap/queryDeps.ts', import.meta.url),
      'utf8',
    )
    const depsImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      depsSource,
    )
    expect(
      depsImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === '../query/stopHooks.js',
      ),
    ).toBe(true)
  })

  test('propagates composed dependencies through nested query boundaries', () => {
    const runtimeSource = readFileSync(
      new URL('../queryRuntime.ts', import.meta.url),
      'utf8',
    )
    expect(runtimeSource).toContain('queryDeps: deps')

    for (const relativePath of [
      '../tasks/LocalMainSessionTask.ts',
      '../tools/AgentTool/runAgentCore.ts',
      '../utils/forkedAgent.ts',
    ]) {
      const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8')
      const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)
      expect(
        imports.some(imported => imported.path.endsWith('/queryRuntime.js')),
      ).toBe(true)
      expect(
        imports.some(imported =>
          imported.path.endsWith('/application/ports/queryDeps.js'),
        ),
      ).toBe(true)
      expect(imports.some(imported => imported.path.endsWith('/query.js'))).toBe(
        false,
      )
      expect(source).toContain('requireQueryDeps(')
    }

    const queryEngineSource = readFileSync(
      new URL('../QueryEngine.ts', import.meta.url),
      'utf8',
    )
    const replSource = readFileSync(
      new URL('../screens/REPL.tsx', import.meta.url),
      'utf8',
    )
    const replLauncherSource = readFileSync(
      new URL('../replLauncher.tsx', import.meta.url),
      'utf8',
    )
    const dialogLauncherSource = readFileSync(
      new URL('../dialogLaunchers.tsx', import.meta.url),
      'utf8',
    )
    const resumeSource = readFileSync(
      new URL('../screens/ResumeConversation.tsx', import.meta.url),
      'utf8',
    )

    expect(queryEngineSource).toContain('deps: queryDeps')
    expect(replSource).toContain('queryDeps: getQueryDeps()')
    expect(replLauncherSource).toContain(
      'loadQueryDeps={loadProductionQueryDeps}',
    )
    expect(dialogLauncherSource).toContain(
      'loadQueryDeps={loadProductionQueryDeps}',
    )
    expect(resumeSource).toContain('loadQueryDeps={loadQueryDeps}')
  })

  test('keeps tool execution independent from the concrete tool registry', () => {
    const executionSource = readFileSync(
      new URL('../infrastructure/tools/toolExecution.ts', import.meta.url),
      'utf8',
    )
    const executionImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      executionSource,
    )

    expect(
      executionImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../../tools.js',
      ),
    ).toBe(false)
  })

  test('injects fork execution at composition instead of compact orchestration', () => {
    const compactCoreSource = readFileSync(
      new URL('../services/compact/compactCore.ts', import.meta.url),
      'utf8',
    )
    const compactFacadeSource = readFileSync(
      new URL('../services/compact/compact.ts', import.meta.url),
      'utf8',
    )
    const compactCoreImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      compactCoreSource,
    )
    const compactFacadeImports = new Bun.Transpiler({
      loader: 'ts',
    }).scanImports(
      compactFacadeSource,
    )

    expect(
      compactCoreImports.some(
        imported => imported.path === '../../utils/forkedAgent.js',
      ),
    ).toBe(false)
    expect(
      compactFacadeImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === '../../utils/forkedAgent.js',
      ),
    ).toBe(true)

    const depsSource = readFileSync(
      new URL('../bootstrap/queryDeps.ts', import.meta.url),
      'utf8',
    )
    const depsImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      depsSource,
    )
    expect(
      depsImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../utils/forkedAgent.js',
      ),
    ).toBe(true)

    for (const [relativePath, forkImport] of [
      ['../commands/compact/compact.ts', '../../utils/forkedAgent.js'],
      ['../screens/REPL.tsx', '../utils/forkedAgent.js'],
      ['../utils/swarm/inProcessRunner.ts', '../forkedAgent.js'],
    ] as const) {
      const callerSource = readFileSync(
        new URL(relativePath, import.meta.url),
        'utf8',
      )
      const callerImports = new Bun.Transpiler({
        loader: relativePath.endsWith('.tsx') ? 'tsx' : 'ts',
      }).scanImports(callerSource)

      expect(
        callerImports.some(
          imported =>
            imported.kind === 'import-statement' &&
            imported.path === forkImport,
        ),
      ).toBe(true)
    }
  })
})
