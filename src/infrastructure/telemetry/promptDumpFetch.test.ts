import { describe, expect, test } from 'bun:test'
import type { PromptDumpState } from '../../application/telemetry/promptDumpTracker.js'
import {
  createPromptDumpFetch,
  type PromptDumpFetchRuntime,
} from './promptDumpFetch.js'

function createState(): PromptDumpState {
  return {
    initialized: false,
    messageCountSeen: 0,
    lastInitDataHash: '',
    lastInitFingerprint: '',
  }
}

describe('prompt-dump fetch decorator', () => {
  test('creates session state and schedules POST request parsing before fetch', async () => {
    const order: string[] = []
    const state = createState()
    const dumpRequest = () => {}
    const response = { ok: false } as Response
    const runtime: PromptDumpFetchRuntime = {
      nowIso: () => 'request-1',
      scheduleRequestDump(callback, body, timestamp, scheduledState, path) {
        order.push('schedule')
        expect(callback).toBe(dumpRequest)
        expect(body).toBe('{"messages":[]}')
        expect(timestamp).toBe('request-1')
        expect(scheduledState).toBe(state)
        expect(path).toBe('/tmp/prompts/agent.jsonl')
      },
      async fetch() {
        order.push('fetch')
        return response
      },
    }
    const fetch = createPromptDumpFetch(
      {
        agentIdOrSessionId: 'agent-1',
        filePath: '/tmp/prompts/agent.jsonl',
        tracker: {
          getOrCreateDumpState(id) {
            order.push(`state:${id}`)
            return state
          },
          dumpRequest,
        },
        isInternalUser: () => true,
        captureResponse: async () => {},
      },
      runtime,
    )

    expect(
      await fetch('https://api.example.test', {
        method: 'POST',
        body: '{"messages":[]}',
      }),
    ).toBe(response)
    expect(order).toEqual(['state:agent-1', 'schedule', 'fetch'])
  })

  test('requires exact POST and a truthy body before capturing a response', async () => {
    const scheduled: string[] = []
    let clones = 0
    let captures = 0
    const response = {
      ok: true,
      clone() {
        clones += 1
        return this
      },
    } as Response
    const runtime: PromptDumpFetchRuntime = {
      nowIso: () => 'request-1',
      scheduleRequestDump(_callback, body) {
        scheduled.push(body)
      },
      fetch: async () => response,
    }
    const fetch = createPromptDumpFetch(
      {
        agentIdOrSessionId: 'agent-1',
        filePath: '/tmp/prompts/agent.jsonl',
        tracker: {
          getOrCreateDumpState: createState,
          dumpRequest: () => {},
        },
        isInternalUser: () => true,
        captureResponse: async () => {
          captures += 1
        },
      },
      runtime,
    )

    await fetch('https://api.example.test', { method: 'post', body: '{}' })
    await fetch('https://api.example.test', { method: 'POST', body: '' })
    await fetch('https://api.example.test', { method: 'POST', body: '{}' })

    expect(scheduled).toEqual(['{}'])
    expect(clones).toBe(1)
    expect(captures).toBe(1)
  })

  test('gates response capture on success and current internal-user state', async () => {
    const captures: string[] = []
    let internal = false
    let ok = true
    let clones = 0
    const response = {
      get ok() {
        return ok
      },
      clone() {
        clones += 1
        return this
      },
    } as Response
    const fetch = createPromptDumpFetch(
      {
        agentIdOrSessionId: 'agent-1',
        filePath: '/tmp/prompts/agent.jsonl',
        tracker: {
          getOrCreateDumpState: createState,
          dumpRequest: () => {},
        },
        isInternalUser: () => internal,
        async captureResponse(_response, timestamp, path) {
          captures.push(`${timestamp}:${path}`)
        },
      },
      {
        nowIso: () => 'request-1',
        scheduleRequestDump: () => {},
        fetch: async () => response,
      },
    )

    await fetch('https://api.example.test', { method: 'POST', body: '{}' })
    internal = true
    ok = false
    await fetch('https://api.example.test', { method: 'POST', body: '{}' })
    ok = true
    await fetch('https://api.example.test', { method: 'POST', body: '{}' })

    expect(clones).toBe(1)
    expect(captures).toEqual([
      'request-1:/tmp/prompts/agent.jsonl',
    ])
  })

  test('propagates fetch and synchronous clone failures', async () => {
    const fetchFailure = new Error('fetch failed')
    const cloneFailure = new Error('clone failed')
    const dependencies = {
      agentIdOrSessionId: 'agent-1',
      filePath: '/tmp/prompts/agent.jsonl',
      tracker: {
        getOrCreateDumpState: createState,
        dumpRequest: () => {},
      },
      isInternalUser: () => true,
      captureResponse: async () => {},
    }

    const failingFetch = createPromptDumpFetch(dependencies, {
      nowIso: () => 'request-1',
      scheduleRequestDump: () => {},
      fetch: async () => {
        throw fetchFailure
      },
    })
    await expect(
      failingFetch('https://api.example.test'),
    ).rejects.toBe(fetchFailure)

    const failingClone = createPromptDumpFetch(dependencies, {
      nowIso: () => 'request-1',
      scheduleRequestDump: () => {},
      fetch: async () =>
        ({
          ok: true,
          clone() {
            throw cloneFailure
          },
        }) as unknown as Response,
    })
    await expect(
      failingClone('https://api.example.test', {
        method: 'POST',
        body: '{}',
      }),
    ).rejects.toBe(cloneFailure)
  })

  test('does not await detached response capture', async () => {
    let finishCapture: (() => void) | undefined
    let captureFinished = false
    const capturePending = new Promise<void>(resolve => {
      finishCapture = resolve
    })
    const response = {
      ok: true,
      clone() {
        return this
      },
    } as Response
    const fetch = createPromptDumpFetch(
      {
        agentIdOrSessionId: 'agent-1',
        filePath: '/tmp/prompts/agent.jsonl',
        tracker: {
          getOrCreateDumpState: createState,
          dumpRequest: () => {},
        },
        isInternalUser: () => true,
        async captureResponse() {
          await capturePending
          captureFinished = true
        },
      },
      {
        nowIso: () => 'request-1',
        scheduleRequestDump: () => {},
        fetch: async () => response,
      },
    )

    expect(
      await fetch('https://api.example.test', {
        method: 'POST',
        body: '{}',
      }),
    ).toBe(response)
    expect(captureFinished).toBe(false)

    finishCapture?.()
    await capturePending
    await Bun.sleep(0)
    expect(captureFinished).toBe(true)
  })
})
