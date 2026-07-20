import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type {
  AgentHookExecutor,
  AgentHookQuery,
} from '../application/ports/agentHook.js'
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

  test('keeps the hook facade free of a static executor-to-query edge', () => {
    const hooksSource = readFileSync(
      new URL('../utils/hooks.ts', import.meta.url),
      'utf8',
    )
    const executorSource = readFileSync(
      new URL('../utils/hooks/execAgentHook.ts', import.meta.url),
      'utf8',
    )
    const compositionSource = readFileSync(
      new URL('./agentHookExecutor.ts', import.meta.url),
      'utf8',
    )
    const hooksImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      hooksSource,
    )
    const executorImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      executorSource,
    )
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
      executorImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../../query.js',
      ),
    ).toBe(false)
    expect(
      executorImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === '../../query/agentHookQuery.js',
      ),
    ).toBe(true)
    expect(
      executorImports.some(imported => imported.path === '../../query.js'),
    ).toBe(false)
    expect(
      executorImports.some(imported => imported.path === '../../tools.js'),
    ).toBe(false)
    expect(
      executorImports.some(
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
