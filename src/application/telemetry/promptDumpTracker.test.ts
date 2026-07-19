import { describe, expect, test } from 'bun:test'
import {
  createPromptDumpTracker,
  type PromptDumpTrackerDependencies,
} from './promptDumpTracker.js'

function createHarness(options?: { gates?: boolean[] }) {
  const appended: Array<{ filePath: string; entries: string[] }> = []
  const hashInputs: string[] = []
  const order: string[] = []
  let timestamp = 0
  let gateIndex = 0

  const dependencies: PromptDumpTrackerDependencies = {
    isInternalUser() {
      order.push('gate')
      return options?.gates?.[gateIndex++] ?? true
    },
    nowIso() {
      timestamp += 1
      return `cache-${timestamp}`
    },
    parseJson(body) {
      order.push('parse')
      return JSON.parse(body)
    },
    serializeJson: JSON.stringify,
    hashString(value) {
      hashInputs.push(value)
      return `hash:${value}`
    },
    appendEntries(filePath, entries) {
      appended.push({ filePath, entries })
    },
  }

  return {
    tracker: createPromptDumpTracker(dependencies),
    appended,
    hashInputs,
    order,
  }
}

describe('prompt-dump application tracker', () => {
  test('keeps only five internal requests and returns snapshots', () => {
    const { tracker } = createHarness()

    for (let index = 1; index <= 6; index += 1) {
      tracker.addApiRequestToCache({ index })
    }

    const snapshot = tracker.getLastApiRequests()
    expect(snapshot).toEqual(
      [2, 3, 4, 5, 6].map(index => ({
        timestamp: `cache-${index}`,
        request: { index },
      })),
    )
    snapshot.length = 0
    expect(tracker.getLastApiRequests()).toHaveLength(5)

    tracker.clearApiRequestCache()
    expect(tracker.getLastApiRequests()).toEqual([])
  })

  test('projects init data and only unseen user messages', () => {
    const { tracker, appended, hashInputs } = createHarness()
    const state = tracker.getOrCreateDumpState('agent-1')
    const firstRequest = {
      model: 'claude',
      tools: [{ name: 'Read' }],
      system: 'abc',
      messages: [
        { role: 'user', content: 'first' },
        { role: 'assistant', content: 'answer' },
      ],
    }

    tracker.dumpRequest(
      JSON.stringify(firstRequest),
      'request-1',
      state,
      '/tmp/dump.jsonl',
    )
    tracker.dumpRequest(
      JSON.stringify({
        ...firstRequest,
        messages: [
          ...firstRequest.messages,
          { role: 'user', content: 'second' },
        ],
      }),
      'request-2',
      state,
      '/tmp/dump.jsonl',
    )

    const { messages: _, ...initData } = firstRequest
    expect(appended).toEqual([
      {
        filePath: '/tmp/dump.jsonl',
        entries: [
          `{"type":"init","timestamp":"request-1","data":${JSON.stringify(initData)}}`,
          JSON.stringify({
            type: 'message',
            timestamp: 'request-1',
            data: firstRequest.messages[0],
          }),
        ],
      },
      {
        filePath: '/tmp/dump.jsonl',
        entries: [
          JSON.stringify({
            type: 'message',
            timestamp: 'request-2',
            data: { role: 'user', content: 'second' },
          }),
        ],
      },
    ])
    expect(hashInputs).toHaveLength(1)
  })

  test('emits system updates only when the cheap fingerprint changes', () => {
    const { tracker, appended, hashInputs } = createHarness()
    const state = tracker.getOrCreateDumpState('agent-1')
    const request = {
      model: 'claude',
      tools: [{ name: 'Read' }],
      system: 'abc',
      messages: [],
    }

    tracker.dumpRequest(
      JSON.stringify(request),
      'request-1',
      state,
      '/tmp/dump.jsonl',
    )
    tracker.dumpRequest(
      JSON.stringify({ ...request, system: 'xyz' }),
      'request-2',
      state,
      '/tmp/dump.jsonl',
    )
    tracker.dumpRequest(
      JSON.stringify({ ...request, system: 'longer' }),
      'request-3',
      state,
      '/tmp/dump.jsonl',
    )

    expect(hashInputs).toHaveLength(2)
    expect(appended[1]?.entries).toEqual([])
    expect(appended[2]?.entries).toEqual([
      `{"type":"system_update","timestamp":"request-3","data":${JSON.stringify({
        model: 'claude',
        tools: [{ name: 'Read' }],
        system: 'longer',
      })}}`,
    ])
  })

  test('parses before applying both internal-user gates', () => {
    const { tracker, appended, order } = createHarness({
      gates: [true, false],
    })
    const state = tracker.getOrCreateDumpState('agent-1')

    tracker.dumpRequest(
      '{"messages":[]}',
      'request-1',
      state,
      '/tmp/dump.jsonl',
    )

    expect(order).toEqual(['parse', 'gate', 'gate'])
    expect(tracker.getLastApiRequests()).toHaveLength(1)
    expect(appended).toEqual([])
  })

  test('isolates session state and swallows malformed requests', () => {
    const { tracker, appended, order } = createHarness()
    const first = tracker.getOrCreateDumpState('agent-1')
    expect(tracker.getOrCreateDumpState('agent-1')).toBe(first)
    const second = tracker.getOrCreateDumpState('agent-2')
    expect(second).not.toBe(first)

    tracker.clearDumpState('agent-1')
    expect(tracker.getOrCreateDumpState('agent-1')).not.toBe(first)
    tracker.clearAllDumpState()
    expect(tracker.getOrCreateDumpState('agent-2')).not.toBe(second)

    tracker.dumpRequest(
      'not-json',
      'request-1',
      first,
      '/tmp/dump.jsonl',
    )
    expect(order.at(-1)).toBe('parse')
    expect(appended).toEqual([])
  })
})
