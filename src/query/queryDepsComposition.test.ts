import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { StopHookCall } from '../application/ports/queryDeps.js'
import {
  createLazyStopHookHandler,
  productionDeps,
} from './deps.js'

describe('query dependency composition', () => {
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

    const depsSource = readFileSync(new URL('./deps.ts', import.meta.url), 'utf8')
    const depsImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      depsSource,
    )
    expect(
      depsImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === './stopHooks.js',
      ),
    ).toBe(true)
  })
})
