import { describe, expect, test } from 'bun:test'
import {
  startRelevantMemoryPrefetch,
  type RelevantMemoryPrefetchDependencies,
} from './relevantMemoryPrefetch.js'

type Attachment = { path: string }

function messages(text = 'find this memory') {
  return [
    {
      type: 'user' as const,
      message: { content: text },
      isMeta: false,
    },
  ]
}

function dependencies(
  overrides: Partial<RelevantMemoryPrefetchDependencies<Attachment>> = {},
): RelevantMemoryPrefetchDependencies<Attachment> {
  return {
    isAutoMemoryEnabled: () => true,
    isRolloutEnabled: () => true,
    maxSessionBytes: 1000,
    createChildController: () => new AbortController(),
    now: () => 100,
    getRelevantMemoryAttachments: async () => [{ path: 'memory.md' }],
    isAbortError: () => false,
    reportError: () => {},
    reportCollected: () => {},
    ...overrides,
  }
}

describe('relevant memory prefetch application lifecycle', () => {
  test('short-circuits gates, missing prompts, short prompts, and byte budgets', () => {
    let searches = 0
    const base = dependencies({
      getRelevantMemoryAttachments: async () => {
        searches++
        return []
      },
    })

    expect(
      startRelevantMemoryPrefetch(
        messages(),
        new AbortController(),
        dependencies({ isAutoMemoryEnabled: () => false }),
      ),
    ).toBeUndefined()
    expect(
      startRelevantMemoryPrefetch([], new AbortController(), base),
    ).toBeUndefined()
    expect(
      startRelevantMemoryPrefetch(
        messages('single'),
        new AbortController(),
        base,
      ),
    ).toBeUndefined()
    expect(
      startRelevantMemoryPrefetch(
        messages(),
        new AbortController(),
        dependencies({ maxSessionBytes: 0 }),
      ),
    ).toBeUndefined()
    expect(searches).toBe(0)
  })

  test('tracks settlement and disposal telemetry while aborting the child only', async () => {
    const parent = new AbortController()
    let child: AbortController | undefined
    const events: unknown[] = []
    const handle = startRelevantMemoryPrefetch(
      messages(),
      parent,
      dependencies({
        createChildController: controller => {
          child = new AbortController()
          controller.signal.addEventListener('abort', () => child?.abort())
          return child
        },
        reportCollected: metadata => events.push(metadata),
      }),
    )

    expect(handle).toBeDefined()
    expect(handle?.consumedOnIteration).toBe(-1)
    await handle!.promise
    await Promise.resolve()
    expect(handle?.settledAt).toBe(100)
    handle!.consumedOnIteration = 0
    handle![Symbol.dispose]()

    expect(child?.signal.aborted).toBe(true)
    expect(parent.signal.aborted).toBe(false)
    expect(events).toEqual([
      {
        hiddenByFirstIteration: true,
        consumedOnIteration: 0,
        latencyMs: 0,
      },
    ])
  })

  test('swallows non-abort search failures after reporting them', async () => {
    let reported: unknown
    const handle = startRelevantMemoryPrefetch(
      messages(),
      new AbortController(),
      dependencies({
        getRelevantMemoryAttachments: async () => {
          throw new Error('ranker failed')
        },
        reportError: error => {
          reported = error
        },
      }),
    )

    await expect(handle?.promise).resolves.toEqual([])
    expect(reported).toBeInstanceOf(Error)
  })
})
