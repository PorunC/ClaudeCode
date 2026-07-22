import { describe, expect, test } from 'bun:test'
import { createGenerateSessionTitleControlFlow } from './runGenerateSessionTitleControlFlow.js'

function createHarness(input?: {
  activeSignal?: AbortSignal
  generatedTitle?: string | null
  generationError?: unknown
  successError?: unknown
}) {
  const trace: unknown[] = []
  const fallbackSignal = new AbortController().signal
  const errors: unknown[] = []
  const flow = createGenerateSessionTitleControlFlow({
    getActiveSignal: () => {
      trace.push('signal:get')
      return input?.activeSignal
    },
    createSignal: () => {
      trace.push('signal:create')
      return fallbackSignal
    },
    generateSessionTitle: async request => {
      trace.push(['generate', request])
      if (input?.generationError) throw input.generationError
      return input?.generatedTitle === null
        ? null
        : (input?.generatedTitle ?? 'Generated title')
    },
  })
  const responder = {
    sendSuccess(title: string | null) {
      trace.push(['success', title])
      if (input?.successError) throw input.successError
    },
    sendError(error: unknown) {
      trace.push(['error', error])
      errors.push(error)
    },
  }

  return { errors, fallbackSignal, flow, responder, trace }
}

const request = {
  description: 'Describe this session',
  persist: true,
}

describe('generate session title SDK control flow', () => {
  test('reuses a live signal and publishes the generated title', async () => {
    const controller = new AbortController()
    const harness = createHarness({ activeSignal: controller.signal })

    await harness.flow(request, harness.responder)

    expect(harness.trace).toEqual([
      'signal:get',
      [
        'generate',
        { ...request, signal: controller.signal },
      ],
      ['success', 'Generated title'],
    ])
  })

  test('replaces an aborted signal before starting generation', async () => {
    const controller = new AbortController()
    controller.abort()
    const harness = createHarness({ activeSignal: controller.signal })

    await harness.flow(request, harness.responder)

    expect(harness.trace).toEqual([
      'signal:get',
      'signal:create',
      ['generate', { ...request, signal: harness.fallbackSignal }],
      ['success', 'Generated title'],
    ])
  })

  test('creates a signal when no active query exists', async () => {
    const harness = createHarness({ generatedTitle: null })

    await harness.flow({ ...request, persist: false }, harness.responder)

    expect(harness.trace).toEqual([
      'signal:get',
      'signal:create',
      [
        'generate',
        { ...request, persist: false, signal: harness.fallbackSignal },
      ],
      ['success', null],
    ])
  })

  test('routes generation failures to the response error port', async () => {
    const error = new Error('generation failed')
    const harness = createHarness({ generationError: error })

    await harness.flow(request, harness.responder)

    expect(harness.errors).toEqual([error])
    expect(harness.trace.at(-1)).toEqual(['error', error])
  })

  test('routes success callback failures through the same error port', async () => {
    const error = new Error('response failed')
    const harness = createHarness({ successError: error })

    await harness.flow(request, harness.responder)

    expect(harness.errors).toEqual([error])
    expect(harness.trace.slice(-2)).toEqual([
      ['success', 'Generated title'],
      ['error', error],
    ])
  })

  test('keeps signal selection synchronous', () => {
    const error = new Error('signal failed')
    const flow = createGenerateSessionTitleControlFlow({
      getActiveSignal() {
        throw error
      },
      createSignal: () => new AbortController().signal,
      generateSessionTitle: async () => null,
    })

    expect(() => flow(request, { sendSuccess() {}, sendError() {} })).toThrow(
      error,
    )
  })

  test('depends only on Application contracts and leaves the CLI non-blocking', async () => {
    const [source, printSource] = await Promise.all([
      Bun.file(
        new URL('./runGenerateSessionTitleControlFlow.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
    ])
    const handler = printSource.slice(
      printSource.indexOf(
        "message.request.subtype === 'generate_session_title'",
      ),
      printSource.indexOf("message.request.subtype === 'side_question'"),
    )

    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(handler).toContain('void generateSessionTitleControl(')
    expect(handler).not.toContain('await options.generateSessionTitle(')
    expect(handler).not.toContain('createAbortController()')
  })
})
