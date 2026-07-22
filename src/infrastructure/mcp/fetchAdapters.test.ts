import { describe, expect, test } from 'bun:test'
import {
  createClaudeAiProxyFetch,
  wrapFetchWithTimeout,
} from './fetchAdapters.js'

describe('MCP fetch adapters', () => {
  test('leaves GET requests untouched for long-lived streams', async () => {
    let seenInit: RequestInit | undefined
    const originalInit: RequestInit = {
      method: 'GET',
      headers: { 'x-test': 'value' },
    }
    const baseFetch = async (_url: string | URL, init?: RequestInit) => {
      seenInit = init
      return new Response('ok')
    }

    await wrapFetchWithTimeout(baseFetch)('https://example.test/events', originalInit)

    expect(seenInit).toBe(originalInit)
    expect(seenInit?.signal).toBeUndefined()
  })

  test('adds the Streamable HTTP Accept header to POST requests', async () => {
    let seenInit: RequestInit | undefined
    const baseFetch = async (_url: string | URL, init?: RequestInit) => {
      seenInit = init
      return new Response('ok')
    }

    await wrapFetchWithTimeout(baseFetch)('https://example.test/messages', {
      method: 'POST',
      headers: { 'x-test': 'value' },
    })

    const headers = new Headers(seenInit?.headers)
    expect(headers.get('accept')).toBe('application/json, text/event-stream')
    expect(headers.get('x-test')).toBe('value')
    expect(seenInit?.signal).toBeInstanceOf(AbortSignal)
  })

  test('does not replace an existing Accept header', async () => {
    let seenInit: RequestInit | undefined
    const baseFetch = async (_url: string | URL, init?: RequestInit) => {
      seenInit = init
      return new Response('ok')
    }

    await wrapFetchWithTimeout(baseFetch)('https://example.test/messages', {
      method: 'POST',
      headers: { Accept: 'application/custom' },
    })

    expect(new Headers(seenInit?.headers).get('accept')).toBe(
      'application/custom',
    )
  })

  test('propagates parent aborts to the request signal', async () => {
    const parent = new AbortController()
    let requestSignal: AbortSignal | undefined
    let resolveRequest!: (response: Response) => void
    const baseFetch = async (_url: string | URL, init?: RequestInit) => {
      requestSignal = init?.signal
      return new Promise<Response>(resolve => {
        resolveRequest = resolve
      })
    }

    const pending = wrapFetchWithTimeout(baseFetch)(
      'https://example.test/messages',
      { method: 'POST', signal: parent.signal },
    )
    parent.abort('cancelled by caller')

    expect(requestSignal?.aborted).toBe(true)
    expect(requestSignal?.reason).toBe('cancelled by caller')
    resolveRequest(new Response('ok'))
    await pending
  })

  test('clears the request timeout after completion', async () => {
    let clearCount = 0
    const originalClearTimeout = globalThis.clearTimeout
    globalThis.clearTimeout = ((handle: any) => {
      clearCount += 1
      return originalClearTimeout(handle)
    }) as typeof globalThis.clearTimeout

    try {
      await wrapFetchWithTimeout(async () => new Response('ok'))(
        'https://example.test/messages',
        { method: 'POST' },
      )
    } finally {
      globalThis.clearTimeout = originalClearTimeout
    }

    expect(clearCount).toBe(1)
  })

  test('keeps the legacy client facade identities', async () => {
    const legacy = await import('../../services/mcp/client.js')
    expect(legacy.createClaudeAiProxyFetch).toBe(createClaudeAiProxyFetch)
    expect(legacy.wrapFetchWithTimeout).toBe(wrapFetchWithTimeout)
  })
})
