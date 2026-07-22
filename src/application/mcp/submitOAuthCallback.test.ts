import { describe, expect, test } from 'bun:test'
import {
  submitMcpOAuthCallback,
  type McpOAuthCallbackSession,
} from './submitOAuthCallback.js'

function createSession(input: {
  trace: string[]
  submitter?: (callbackUrl: string) => void
  authPromise?: Promise<void>
}): McpOAuthCallbackSession {
  return {
    getCallbackSubmitter: serverName => {
      input.trace.push(`submitter:get:${serverName}`)
      return input.submitter
    },
    markManualCallbackUsed: serverName =>
      input.trace.push(`manual:add:${serverName}`),
    getAuthPromise: serverName => {
      input.trace.push(`auth:get:${serverName}`)
      return input.authPromise
    },
  }
}

describe('MCP OAuth callback Application flow', () => {
  test('returns no-active without validating or mutating session state', async () => {
    const trace: string[] = []
    const outcome = await submitMcpOAuthCallback({
      serverName: 'missing',
      callbackUrl: 'not a url',
      session: createSession({ trace }),
    })

    expect(outcome).toEqual({
      type: 'no-active-flow',
      serverName: 'missing',
    })
    expect(trace).toEqual(['submitter:get:missing'])
  })

  test('rejects an invalid URL before marking or submitting', async () => {
    const trace: string[] = []
    const outcome = await submitMcpOAuthCallback({
      serverName: 'server',
      callbackUrl: 'https://callback.test/',
      session: createSession({
        trace,
        submitter: callbackUrl => trace.push(`submit:${callbackUrl}`),
      }),
    })

    expect(outcome).toEqual({ type: 'invalid-callback-url' })
    expect(trace).toEqual(['submitter:get:server'])
  })

  test('marks, submits, and succeeds immediately without an auth promise', async () => {
    const trace: string[] = []
    const outcome = await submitMcpOAuthCallback({
      serverName: 'server',
      callbackUrl: 'https://callback.test/?code=value',
      session: createSession({
        trace,
        submitter: callbackUrl => trace.push(`submit:${callbackUrl}`),
      }),
    })

    expect(outcome).toEqual({ type: 'success' })
    expect(trace).toEqual([
      'submitter:get:server',
      'manual:add:server',
      'submit:https://callback.test/?code=value',
      'auth:get:server',
    ])
  })

  test('awaits auth completion and preserves rejection identity', async () => {
    const trace: string[] = []
    const failure = new Error('token exchange failed')
    const outcome = await submitMcpOAuthCallback({
      serverName: 'server',
      callbackUrl: 'https://callback.test/?error=denied',
      session: createSession({
        trace,
        submitter: () => trace.push('submit'),
        authPromise: Promise.reject(failure),
      }),
    })

    expect(outcome).toEqual({ type: 'authentication-failed', error: failure })
    expect(trace).toEqual([
      'submitter:get:server',
      'manual:add:server',
      'submit',
      'auth:get:server',
    ])
  })

  test('propagates submitter exceptions before reading auth state', async () => {
    const trace: string[] = []
    const failure = new Error('submit failed')

    await expect(
      submitMcpOAuthCallback({
        serverName: 'server',
        callbackUrl: 'https://callback.test/?code=value',
        session: createSession({
          trace,
          submitter: () => {
            trace.push('submit:failed')
            throw failure
          },
        }),
      }),
    ).rejects.toBe(failure)
    expect(trace).toEqual([
      'submitter:get:server',
      'manual:add:server',
      'submit:failed',
    ])
  })

  test('depends only on Domain policy and injected session ports', async () => {
    const source = await Bun.file(
      new URL('./submitOAuthCallback.ts', import.meta.url),
    ).text()

    expect(source).toContain('../../domain/mcp/oauthCallbackUrl.js')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
