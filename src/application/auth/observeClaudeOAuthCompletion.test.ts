import { describe, expect, test } from 'bun:test'
import {
  observeClaudeOAuthCompletion,
  type ClaudeOAuthManualCodeService,
} from './observeClaudeOAuthCompletion.js'
import type {
  ClaudeOAuthActiveFlow,
  ClaudeOAuthControlSession,
} from './runClaudeAuthenticateControlFlow.js'

type TestService = ClaudeOAuthManualCodeService & { id: string }
type TestAccount = { email: string }

function deferred() {
  let resolve!: () => void
  let reject!: (error: unknown) => void
  const promise = new Promise<void>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function createSession(
  trace: string[],
  initial: ClaudeOAuthActiveFlow<TestService> | null,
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
  return { session, setActive: (flow: typeof active) => (active = flow) }
}

function createService(trace: string[], id = 'current'): TestService {
  return {
    id,
    handleManualAuthCodeInput: input =>
      trace.push(`manual:${input.authorizationCode}:${input.state}`),
  }
}

describe('Claude OAuth completion Application flow', () => {
  test('returns no-active without reading account state or sending output', () => {
    const trace: string[] = []
    const { session } = createSession(trace, null)

    const outcome = observeClaudeOAuthCompletion({
      session,
      readAccount: () => {
        trace.push('account:read')
        return { email: 'unused' }
      },
      onSuccess: () => trace.push('response:success'),
      onFailure: () => trace.push('response:failure'),
    })

    expect(outcome).toEqual({ type: 'no-active-flow' })
    expect(trace).toEqual(['session:get'])
  })

  test('submits a manual code synchronously and observes success detached', async () => {
    const trace: string[] = []
    const completion = deferred()
    const service = createService(trace)
    const { session } = createSession(trace, {
      service,
      flow: completion.promise,
    })

    const outcome = observeClaudeOAuthCompletion<TestService, TestAccount>({
      session,
      manualCode: { authorizationCode: 'code', state: 'state' },
      readAccount: () => {
        trace.push('account:read')
        return { email: 'user@example.com' }
      },
      onSuccess: account => trace.push(`response:success:${account.email}`),
      onFailure: error => trace.push(`response:failure:${error}`),
    })

    expect(outcome).toEqual({ type: 'scheduled' })
    expect(trace).toEqual(['session:get', 'manual:code:state'])

    completion.resolve()
    await completion.promise
    await Promise.resolve()

    expect(trace).toEqual([
      'session:get',
      'manual:code:state',
      'account:read',
      'response:success:user@example.com',
    ])
  })

  test('wait-only completion does not submit a manual code', async () => {
    const trace: string[] = []
    const completion = Promise.resolve()
    const { session } = createSession(trace, {
      service: createService(trace),
      flow: completion,
    })

    const outcome = observeClaudeOAuthCompletion({
      session,
      readAccount: () => {
        trace.push('account:read')
        return { email: 'user@example.com' }
      },
      onSuccess: account => trace.push(`response:success:${account.email}`),
      onFailure: error => trace.push(`response:failure:${error}`),
    })

    expect(outcome).toEqual({ type: 'scheduled' })
    expect(trace).toEqual(['session:get'])
    await completion
    await Promise.resolve()
    expect(trace).toEqual([
      'session:get',
      'account:read',
      'response:success:user@example.com',
    ])
  })

  test('forwards flow rejection identity without reading account state', async () => {
    const trace: string[] = []
    const completion = deferred()
    const failure = new Error('token exchange failed')
    const { session } = createSession(trace, {
      service: createService(trace),
      flow: completion.promise,
    })

    const outcome = observeClaudeOAuthCompletion({
      session,
      readAccount: () => {
        trace.push('account:read')
        return { email: 'unused' }
      },
      onSuccess: () => trace.push('response:success'),
      onFailure: error =>
        trace.push(`response:failure:${error === failure ? 'same' : 'other'}`),
    })

    expect(outcome).toEqual({ type: 'scheduled' })
    completion.reject(failure)
    await completion.promise.catch(() => undefined)
    await Promise.resolve()
    expect(trace).toEqual(['session:get', 'response:failure:same'])
  })

  test('keeps observing the captured flow after the session is replaced', async () => {
    const trace: string[] = []
    const firstCompletion = deferred()
    const { session, setActive } = createSession(trace, {
      service: createService(trace, 'first'),
      flow: firstCompletion.promise,
    })

    const outcome = observeClaudeOAuthCompletion({
      session,
      readAccount: () => {
        trace.push('account:read:first')
        return { email: 'first@example.com' }
      },
      onSuccess: account => trace.push(`response:success:${account.email}`),
      onFailure: error => trace.push(`response:failure:${error}`),
    })
    setActive({
      service: createService(trace, 'second'),
      flow: new Promise<void>(() => {}),
    })

    firstCompletion.resolve()
    await firstCompletion.promise
    await Promise.resolve()

    expect(outcome).toEqual({ type: 'scheduled' })
    expect(trace).toEqual([
      'session:get',
      'account:read:first',
      'response:success:first@example.com',
    ])
  })

  test('propagates a synchronous manual submission failure before observing', async () => {
    const trace: string[] = []
    const completion = deferred()
    const failure = new Error('manual code rejected')
    const service: TestService = {
      id: 'current',
      handleManualAuthCodeInput: () => {
        trace.push('manual:failed')
        throw failure
      },
    }
    const { session } = createSession(trace, {
      service,
      flow: completion.promise,
    })

    expect(() =>
      observeClaudeOAuthCompletion({
        session,
        manualCode: { authorizationCode: 'code', state: 'state' },
        readAccount: () => {
          trace.push('account:read')
          return { email: 'unused' }
        },
        onSuccess: () => trace.push('response:success'),
        onFailure: () => trace.push('response:failure'),
      }),
    ).toThrow(failure)

    completion.resolve()
    await completion.promise
    await Promise.resolve()
    expect(trace).toEqual(['session:get', 'manual:failed'])
  })

  test('keeps concrete OAuth, CLI, SDK, and runtime dependencies out of Application', async () => {
    const source = await Bun.file(
      new URL('./observeClaudeOAuthCompletion.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('services/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@anthropic-ai')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
