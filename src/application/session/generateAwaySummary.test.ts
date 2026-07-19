import { describe, expect, test } from 'bun:test'
import {
  generateAwaySummary,
  type GenerateAwaySummaryDependencies,
} from './generateAwaySummary.js'

type Message = { id: number }

function createDependencies(
  overrides: Partial<GenerateAwaySummaryDependencies<Message>> = {},
): GenerateAwaySummaryDependencies<Message> {
  return {
    getSessionMemoryContent: async () => null,
    requestSummary: async () => ({
      isApiErrorMessage: false,
      text: 'summary',
    }),
    isUserAbortError: () => false,
    reportApiError: () => {},
    reportFailure: () => {},
    ...overrides,
  }
}

describe('away summary application flow', () => {
  test('returns before reading storage when the transcript is empty', async () => {
    let readMemory = false
    const result = await generateAwaySummary(
      createDependencies({
        getSessionMemoryContent: async () => {
          readMemory = true
          return null
        },
      }),
      [],
      new AbortController().signal,
    )

    expect(result).toBeNull()
    expect(readMemory).toBe(false)
  })

  test('requests a recap for only the 30 most recent messages', async () => {
    const messages = Array.from({ length: 35 }, (_, id) => ({ id }))
    const signal = new AbortController().signal
    let request:
      | { messages: readonly Message[]; memory: string | null; signal: AbortSignal }
      | undefined

    const result = await generateAwaySummary(
      createDependencies({
        getSessionMemoryContent: async () => 'remembered context',
        requestSummary: async (recentMessages, memory, receivedSignal) => {
          request = {
            messages: recentMessages,
            memory,
            signal: receivedSignal,
          }
          return { isApiErrorMessage: false, text: 'continue with tests' }
        },
      }),
      messages,
      signal,
    )

    expect(result).toBe('continue with tests')
    expect(request).toEqual({
      messages: messages.slice(5),
      memory: 'remembered context',
      signal,
    })
    expect(messages).toHaveLength(35)
  })

  test('reports API error text and preserves the null fallback', async () => {
    let reported: string | undefined
    const result = await generateAwaySummary(
      createDependencies({
        requestSummary: async () => ({
          isApiErrorMessage: true,
          text: 'rate limited',
        }),
        reportApiError: text => {
          reported = text
        },
      }),
      [{ id: 1 }],
      new AbortController().signal,
    )

    expect(result).toBeNull()
    expect(reported).toBe('rate limited')
  })

  test('suppresses SDK and signal abort failures', async () => {
    const sdkAbort = new Error('SDK abort')
    let failures = 0
    const dependencies = createDependencies({
      requestSummary: async () => {
        throw sdkAbort
      },
      isUserAbortError: error => error === sdkAbort,
      reportFailure: () => {
        failures += 1
      },
    })

    expect(
      await generateAwaySummary(
        dependencies,
        [{ id: 1 }],
        new AbortController().signal,
      ),
    ).toBeNull()

    const controller = new AbortController()
    controller.abort()
    expect(
      await generateAwaySummary(
        createDependencies({
          requestSummary: async () => {
            throw new Error('signal abort')
          },
          reportFailure: () => {
            failures += 1
          },
        }),
        [{ id: 1 }],
        controller.signal,
      ),
    ).toBeNull()
    expect(failures).toBe(0)
  })

  test('reports non-abort failures from storage or the model request', async () => {
    const failure = new Error('memory unavailable')
    let reported: unknown
    const result = await generateAwaySummary(
      createDependencies({
        getSessionMemoryContent: async () => {
          throw failure
        },
        reportFailure: error => {
          reported = error
        },
      }),
      [{ id: 1 }],
      new AbortController().signal,
    )

    expect(result).toBeNull()
    expect(reported).toBe(failure)
  })
})
