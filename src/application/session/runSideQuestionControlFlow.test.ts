import { describe, expect, test } from 'bun:test'
import { createSideQuestionControlFlow } from './runSideQuestionControlFlow.js'

function createHarness(input?: {
  cacheError?: unknown
  saved?: boolean
  runError?: unknown
  successError?: unknown
}) {
  const cacheSafeParams = { id: 'cache-safe' }
  const result = { response: 'Side answer', usage: 5 }
  const trace: unknown[] = []
  const errors: unknown[] = []
  const flow = createSideQuestionControlFlow({
    getSavedCacheSafeParams: () => {
      trace.push('cache:get')
      if (input?.cacheError) throw input.cacheError
      return input?.saved === false ? null : cacheSafeParams
    },
    refreshSavedCacheSafeParams: saved => {
      trace.push(['cache:refresh', saved])
      return { ...saved, refreshed: true }
    },
    buildFallbackCacheSafeParams: async () => {
      trace.push('cache:fallback')
      return { ...cacheSafeParams, fallback: true }
    },
    runSideQuestion: async request => {
      trace.push(['run', request])
      if (input?.runError) throw input.runError
      return result
    },
  })
  const responder = {
    sendSuccess(received: typeof result) {
      trace.push(['success', received])
      if (input?.successError) throw input.successError
    },
    sendError(error: unknown) {
      trace.push(['error', error])
      errors.push(error)
    },
  }

  return { cacheSafeParams, errors, flow, responder, result, trace }
}

describe('side question SDK control flow', () => {
  test('resolves cache parameters, runs the question, and publishes the result', async () => {
    const harness = createHarness()

    await harness.flow('What changed?', harness.responder)

    expect(harness.trace).toEqual([
      'cache:get',
      ['cache:refresh', harness.cacheSafeParams],
      [
        'run',
        {
          question: 'What changed?',
          cacheSafeParams: { ...harness.cacheSafeParams, refreshed: true },
        },
      ],
      ['success', harness.result],
    ])
  })

  test('does not run the question after cache resolution fails', async () => {
    const error = new Error('cache failed')
    const harness = createHarness({ cacheError: error })

    await harness.flow('Question', harness.responder)

    expect(harness.errors).toEqual([error])
    expect(harness.trace).toEqual(['cache:get', ['error', error]])
  })

  test('routes question failures through the response error port', async () => {
    const error = new Error('question failed')
    const harness = createHarness({ runError: error })

    await harness.flow('Question', harness.responder)

    expect(harness.errors).toEqual([error])
    expect(harness.trace.at(-1)).toEqual(['error', error])
  })

  test('routes success callback failures through the same error port', async () => {
    const error = new Error('response failed')
    const harness = createHarness({ successError: error })

    await harness.flow('Question', harness.responder)

    expect(harness.errors).toEqual([error])
    expect(harness.trace.slice(-2)).toEqual([
      ['success', harness.result],
      ['error', error],
    ])
  })

  test('starts a saved-cache question before returning its pending task', async () => {
    let release!: () => void
    const wait = new Promise<void>(resolve => {
      release = resolve
    })
    const trace: string[] = []
    const flow = createSideQuestionControlFlow({
      getSavedCacheSafeParams: () => 'saved',
      refreshSavedCacheSafeParams: saved => saved,
      buildFallbackCacheSafeParams: async () => 'fallback',
      async runSideQuestion() {
        trace.push('run:start')
        await wait
        return 'result'
      },
    })

    const task = flow('Question', {
      sendSuccess: () => trace.push('success'),
      sendError: () => trace.push('error'),
    })
    expect(trace).toEqual(['run:start'])
    release()
    await task
    expect(trace).toEqual(['run:start', 'success'])
  })

  test('awaits fallback cache construction before running the question', async () => {
    const harness = createHarness({ saved: false })

    await harness.flow('Question', harness.responder)

    expect(harness.trace.slice(0, 3)).toEqual([
      'cache:get',
      'cache:fallback',
      [
        'run',
        {
          question: 'Question',
          cacheSafeParams: { ...harness.cacheSafeParams, fallback: true },
        },
      ],
    ])
  })

  test('depends only on injected ports and leaves the CLI handler thin', async () => {
    const [source, printSource] = await Promise.all([
      Bun.file(
        new URL('./runSideQuestionControlFlow.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
    ])
    const handler = printSource.slice(
      printSource.indexOf("message.request.subtype === 'side_question'"),
      printSource.indexOf("subtype === 'set_proactive'"),
    )

    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(handler).toContain('void sideQuestionControl(')
    expect(handler).not.toContain('getLastCacheSafeParams()')
    expect(handler).not.toContain('buildSideQuestionFallbackParams(')
    expect(handler).not.toContain('runSideQuestion(')
    expect(handler).not.toContain('createAbortController()')
  })
})
