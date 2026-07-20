import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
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
  productionDeps as productionDepsOwner,
} from '../bootstrap/queryDeps.js'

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

  test('resolves deprecated tool aliases in the production runtime', () => {
    const fallbackTool = productionDeps().resolveFallbackTool('KillShell')

    expect(fallbackTool?.name).toBe('TaskStop')
    expect(fallbackTool?.aliases).toContain('KillShell')
  })

  test('keeps the query loop independent from the stop-hook implementation', () => {
    const querySource = readFileSync(
      new URL('../query.ts', import.meta.url),
      'utf8',
    )
    const queryImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      querySource,
    )

    expect(
      queryImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './query/stopHooks.js',
      ),
    ).toBe(false)
    expect(
      queryImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './bootstrap/queryDeps.js',
      ),
    ).toBe(false)
    expect(
      queryImports.some(
        imported =>
          imported.kind === 'require-call' &&
          imported.path === './bootstrap/queryDeps.js',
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
          imported.kind === 'dynamic-import' &&
          imported.path === '../query/stopHooks.js',
      ),
    ).toBe(true)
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
    const compactSource = readFileSync(
      new URL('../services/compact/compact.ts', import.meta.url),
      'utf8',
    )
    const compactImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      compactSource,
    )

    expect(
      compactImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../../utils/forkedAgent.js',
      ),
    ).toBe(false)
    expect(
      compactImports.some(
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
