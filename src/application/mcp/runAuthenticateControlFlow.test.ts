import { describe, expect, test } from 'bun:test'
import {
  runMcpAuthenticateControlFlow,
  type McpAuthenticateControlSession,
  type RunMcpAuthenticateControlFlowOptions,
} from './runAuthenticateControlFlow.js'

type Config = { type: string }
type Submit = (url: string) => void
type Controller = {
  signal: { id: string }
  abort(): void
}
type Options = RunMcpAuthenticateControlFlowOptions<
  Config,
  Controller['signal'],
  Controller,
  Submit
>

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function createHarness(overrides: Partial<Options> = {}) {
  const trace: string[] = []
  const auth = deferred<void>()
  const previousController: Controller = {
    signal: { id: 'previous' },
    abort: () => trace.push('abort:previous'),
  }
  const controller: Controller = {
    signal: { id: 'current' },
    abort: () => trace.push('abort:current'),
  }
  let active: Controller | undefined = previousController
  let manualCallbackUsed = false
  let onAuthorizationUrl: ((url: string) => void) | undefined

  const session: McpAuthenticateControlSession<Controller, Submit> = {
    getActiveFlow: serverName => {
      trace.push(`active:get:${serverName}`)
      return active
    },
    setActiveFlow: (serverName, next) => {
      trace.push(`active:set:${serverName}:${next.signal.id}`)
      active = next
    },
    setCallbackSubmitter: (serverName, submit) => {
      trace.push(`submitter:set:${serverName}`)
      submit('callback')
    },
    setAuthPromise: (serverName, promise) => {
      trace.push(`auth:set:${serverName}:${promise === auth.promise}`)
    },
    wasManualCallbackUsed: serverName => {
      trace.push(`manual:${serverName}:${manualCallbackUsed}`)
      return manualCallbackUsed
    },
    clearIfActive: (serverName, current) => {
      trace.push(`clear:${serverName}:${active === current}`)
      if (active === current) active = undefined
    },
  }

  const options: Options = {
    serverName: 'server',
    config: { type: 'http' },
    session,
    createAbortController: () => {
      trace.push('controller:create')
      return controller
    },
    startOAuth: input => {
      trace.push(`oauth:start:${input.serverName}:${input.signal.id}`)
      onAuthorizationUrl = input.onAuthorizationUrl
      input.onWaitingForCallback(() => trace.push('submit:callback'))
      return auth.promise
    },
    sendResponse: response =>
      trace.push(`response:${JSON.stringify(response)}`),
    isServerDisabled: serverName => {
      trace.push(`disabled:${serverName}:false`)
      return false
    },
    reconnect: async (serverName, config) => {
      trace.push(`reconnect:${serverName}:${config.type}`)
    },
    logFailure: error => trace.push(`failure:${String(error)}`),
    ...overrides,
  }

  return {
    auth,
    controller,
    options,
    setManualCallbackUsed(value: boolean) {
      manualCallbackUsed = value
    },
    emitAuthUrl(url: string) {
      onAuthorizationUrl?.(url)
    },
    trace,
  }
}

describe('MCP authenticate control Application flow', () => {
  test('responds with the auth URL, stores auth state, reconnects, and cleans up', async () => {
    const harness = createHarness()
    const flowPromise = runMcpAuthenticateControlFlow(harness.options)
    harness.emitAuthUrl('https://auth')
    const flow = await flowPromise

    expect(harness.trace).toEqual([
      'active:get:server',
      'abort:previous',
      'controller:create',
      'active:set:server:current',
      'oauth:start:server:current',
      'submitter:set:server',
      'submit:callback',
      'response:{"authUrl":"https://auth","requiresUserAction":true}',
      'auth:set:server:true',
    ])

    harness.auth.resolve()
    await flow.completionPromise
    expect(harness.trace.slice(-4)).toEqual([
      'disabled:server:false',
      'manual:server:false',
      'reconnect:server:http',
      'clear:server:true',
    ])
  })

  test('responds without user action when OAuth completes before a URL', async () => {
    const harness = createHarness({
      isServerDisabled: serverName => {
        harness.trace.push(`disabled:${serverName}:true`)
        return true
      },
    })
    harness.auth.resolve()
    const flow = await runMcpAuthenticateControlFlow(harness.options)
    await flow.completionPromise

    expect(harness.trace).toContain(
      'response:{"requiresUserAction":false}',
    )
    expect(harness.trace).not.toContain('manual:server:false')
    expect(harness.trace.some(entry => entry.startsWith('reconnect:'))).toBe(
      false,
    )
  })

  test('skips automatic reconnect after a manual callback', async () => {
    const harness = createHarness()
    harness.setManualCallbackUsed(true)
    const flowPromise = runMcpAuthenticateControlFlow(harness.options)
    harness.emitAuthUrl('https://auth')
    const flow = await flowPromise

    harness.auth.resolve()
    await flow.completionPromise
    expect(harness.trace).toContain('manual:server:true')
    expect(harness.trace.some(entry => entry.startsWith('reconnect:'))).toBe(
      false,
    )
  })

  test('logs background failures and still performs conditional cleanup', async () => {
    const harness = createHarness()
    const failure = new Error('OAuth failed')
    const flowPromise = runMcpAuthenticateControlFlow(harness.options)
    harness.emitAuthUrl('https://auth')
    const flow = await flowPromise

    harness.auth.reject(failure)
    await flow.completionPromise
    expect(harness.trace.slice(-2)).toEqual([
      'failure:Error: OAuth failed',
      'clear:server:true',
    ])
  })

  test('preserves an early OAuth rejection before response and supervision setup', async () => {
    const failure = new Error('early failure')
    const harness = createHarness({
      startOAuth: () => Promise.reject(failure),
    })

    await expect(
      runMcpAuthenticateControlFlow(harness.options),
    ).rejects.toBe(failure)
    expect(harness.trace.some(entry => entry.startsWith('response:'))).toBe(
      false,
    )
    expect(harness.trace.some(entry => entry.startsWith('auth:set:'))).toBe(
      false,
    )
    expect(harness.trace.some(entry => entry.startsWith('clear:'))).toBe(false)
  })

  test('keeps runtime, SDK, CLI, and service implementations out of Application', async () => {
    const source = await Bun.file(
      new URL('./runAuthenticateControlFlow.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
