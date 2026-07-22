import { describe, expect, test } from 'bun:test'
import {
  runClaudeAuthenticateControlFlow,
  type ClaudeOAuthActiveFlow,
  type ClaudeOAuthControlSession,
  type ClaudeOAuthService,
} from './runClaudeAuthenticateControlFlow.js'

type TestTokens = { accessToken: string }
type TestService = ClaudeOAuthService<TestTokens> & { id: string }

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(resolvePromise => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function createSession(
  trace: string[],
  initial: ClaudeOAuthActiveFlow<TestService> | null = null,
) {
  let active = initial
  const session: ClaudeOAuthControlSession<TestService> = {
    getActiveFlow: () => {
      trace.push('session:get')
      return active
    },
    setActiveFlow: flow => {
      trace.push(`session:set:${flow.service.id}`)
      active = flow
    },
    clearIfActive: service => {
      trace.push(`session:clear:${service.id}`)
      if (active?.service === service) active = null
    },
  }
  return { session, getActive: () => active }
}

describe('Claude authenticate control Application flow', () => {
  test('cleans a prior flow and returns URLs with the default login mode', async () => {
    const trace: string[] = []
    const tokenResult = deferred<TestTokens>()
    const previousService = {
      id: 'previous',
      startOAuthFlow: () => Promise.resolve({ accessToken: 'unused' }),
      cleanup: () => trace.push('service:cleanup:previous'),
    }
    const previousFlow = Promise.resolve()
    const { session, getActive } = createSession(trace, {
      service: previousService,
      flow: previousFlow,
    })
    const service: TestService = {
      id: 'current',
      startOAuthFlow: async (handleUrls, options) => {
        trace.push(
          `service:start:${options.loginWithClaudeAi}:${options.skipBrowserOpen}`,
        )
        await handleUrls('manual-url', 'automatic-url')
        return tokenResult.promise
      },
      cleanup: () => trace.push('service:cleanup:current'),
    }

    const outcome = await runClaudeAuthenticateControlFlow({
      loginWithClaudeAi: undefined,
      session,
      createService: () => {
        trace.push('service:create')
        return service
      },
      installTokens: async () => trace.push('tokens:install'),
      recordFlowStart: value => trace.push(`event:start:${value}`),
      recordFlowSuccess: value => trace.push(`event:success:${value}`),
      logFlowFailure: error => trace.push(`failure:${error}`),
    })

    expect(outcome).toEqual({
      type: 'success',
      manualUrl: 'manual-url',
      automaticUrl: 'automatic-url',
    })
    expect(getActive()?.service).toBe(service)
    expect(trace).toEqual([
      'session:get',
      'service:cleanup:previous',
      'event:start:true',
      'service:create',
      'service:start:true:true',
      'session:set:current',
    ])
  })

  test('installs tokens before success telemetry and cleans the matching flow', async () => {
    const trace: string[] = []
    const tokenResult = deferred<TestTokens>()
    const { session, getActive } = createSession(trace)
    const service: TestService = {
      id: 'current',
      startOAuthFlow: async (handleUrls, options) => {
        trace.push(`service:start:${options.loginWithClaudeAi}`)
        await handleUrls('manual-url')
        return tokenResult.promise
      },
      cleanup: () => trace.push('service:cleanup:current'),
    }

    const outcome = await runClaudeAuthenticateControlFlow({
      loginWithClaudeAi: false,
      session,
      createService: () => service,
      installTokens: async tokens =>
        trace.push(`tokens:install:${tokens.accessToken}`),
      recordFlowStart: value => trace.push(`event:start:${value}`),
      recordFlowSuccess: value => trace.push(`event:success:${value}`),
      logFlowFailure: error => trace.push(`failure:${error}`),
    })
    const active = getActive()

    expect(outcome).toEqual({
      type: 'success',
      manualUrl: 'manual-url',
      automaticUrl: undefined,
    })
    expect(active).not.toBeNull()

    tokenResult.resolve({ accessToken: 'token' })
    await active!.flow

    expect(getActive()).toBeNull()
    expect(trace).toEqual([
      'session:get',
      'event:start:false',
      'service:start:false',
      'session:set:current',
      'tokens:install:token',
      'event:success:false',
      'service:cleanup:current',
      'session:clear:current',
    ])
  })

  test('returns and observes an early OAuth failure before any URLs', async () => {
    const trace: string[] = []
    const failure = new Error('listener failed')
    const { session, getActive } = createSession(trace)
    const service: TestService = {
      id: 'current',
      startOAuthFlow: () => Promise.reject(failure),
      cleanup: () => trace.push('service:cleanup:current'),
    }

    const outcome = await runClaudeAuthenticateControlFlow({
      loginWithClaudeAi: true,
      session,
      createService: () => service,
      installTokens: async () => trace.push('tokens:install'),
      recordFlowStart: value => trace.push(`event:start:${value}`),
      recordFlowSuccess: value => trace.push(`event:success:${value}`),
      logFlowFailure: error =>
        trace.push(`failure:${error === failure ? 'same' : 'different'}`),
    })

    expect(outcome).toEqual({ type: 'error', error: failure })
    expect(getActive()).toBeNull()
    expect(trace).toEqual([
      'session:get',
      'event:start:true',
      'session:set:current',
      'service:cleanup:current',
      'session:clear:current',
      'failure:same',
    ])
  })

  test('reports completion without URLs after token installation', async () => {
    const trace: string[] = []
    const { session } = createSession(trace)
    const service: TestService = {
      id: 'current',
      startOAuthFlow: () => Promise.resolve({ accessToken: 'token' }),
      cleanup: () => trace.push('service:cleanup:current'),
    }

    const outcome = await runClaudeAuthenticateControlFlow({
      loginWithClaudeAi: true,
      session,
      createService: () => service,
      installTokens: async tokens =>
        trace.push(`tokens:install:${tokens.accessToken}`),
      recordFlowStart: value => trace.push(`event:start:${value}`),
      recordFlowSuccess: value => trace.push(`event:success:${value}`),
      logFlowFailure: error => trace.push(`failure:${error}`),
    })

    expect(outcome.type).toBe('error')
    expect(
      outcome.type === 'error' && outcome.error instanceof Error
        ? outcome.error.message
        : null,
    ).toBe('OAuth flow completed without producing auth URLs')
    expect(trace).toEqual([
      'session:get',
      'event:start:true',
      'session:set:current',
      'tokens:install:token',
      'event:success:true',
      'service:cleanup:current',
      'session:clear:current',
    ])
  })

  test('preserves token installation failure identity and supervision', async () => {
    const trace: string[] = []
    const failure = new Error('token install failed')
    const { session } = createSession(trace)
    const service: TestService = {
      id: 'current',
      startOAuthFlow: () => Promise.resolve({ accessToken: 'token' }),
      cleanup: () => trace.push('service:cleanup:current'),
    }

    const outcome = await runClaudeAuthenticateControlFlow({
      loginWithClaudeAi: true,
      session,
      createService: () => service,
      installTokens: async () => {
        throw failure
      },
      recordFlowStart: value => trace.push(`event:start:${value}`),
      recordFlowSuccess: value => trace.push(`event:success:${value}`),
      logFlowFailure: error =>
        trace.push(`failure:${error === failure ? 'same' : 'different'}`),
    })

    expect(outcome).toEqual({ type: 'error', error: failure })
    expect(trace).toEqual([
      'session:get',
      'event:start:true',
      'session:set:current',
      'service:cleanup:current',
      'session:clear:current',
      'failure:same',
    ])
  })

  test('keeps concrete OAuth, CLI, SDK, and runtime dependencies out of Application', async () => {
    const source = await Bun.file(
      new URL('./runClaudeAuthenticateControlFlow.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('services/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@anthropic-ai')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
