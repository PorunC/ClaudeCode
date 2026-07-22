import { describe, expect, test } from 'bun:test'
import {
  runRemoteControlInitialization,
  type RemoteControlInitializationDependencies,
} from './runRemoteControlInitialization.js'

type Handle = { id: string }

function deferred() {
  let resolve!: () => void
  let reject!: (error: unknown) => void
  const promise = new Promise<void>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function createDependencies(
  trace: string[],
  overrides: Partial<RemoteControlInitializationDependencies<Handle>> = {},
): RemoteControlInitializationDependencies<Handle> {
  return {
    getPendingTeardown: () => undefined,
    clearPendingTeardown: () => trace.push('teardown:clear'),
    isCancelled: () => false,
    initialize: async () => {
      trace.push('initialize')
      return { id: 'connected' }
    },
    disposeCancelledHandle: handle =>
      trace.push(`dispose:${handle.id}`),
    onWaitingForTeardown: () => trace.push('teardown:wait'),
    onPendingTeardownComplete: () => trace.push('teardown:complete'),
    onInitializationCancelled: handle =>
      trace.push(`cancelled:${handle?.id ?? 'none'}`),
    ...overrides,
  }
}

describe('remote control initialization Application flow', () => {
  test('returns a connected handle without teardown work', async () => {
    const trace: string[] = []

    const outcome = await runRemoteControlInitialization(
      createDependencies(trace),
    )

    expect(outcome).toEqual({
      type: 'connected',
      handle: { id: 'connected' },
    })
    expect(trace).toEqual(['initialize'])
  })

  test('preserves an unavailable initialization result', async () => {
    const trace: string[] = []

    const outcome = await runRemoteControlInitialization(
      createDependencies(trace, {
        initialize: async () => {
          trace.push('initialize:null')
          return null
        },
      }),
    )

    expect(outcome).toEqual({ type: 'unavailable' })
    expect(trace).toEqual(['initialize:null'])
  })

  test('waits for pending teardown before clearing it and initializing', async () => {
    const trace: string[] = []
    const teardown = deferred()
    const initialization = runRemoteControlInitialization(
      createDependencies(trace, {
        getPendingTeardown: () => teardown.promise,
      }),
    )

    await Promise.resolve()
    expect(trace).toEqual(['teardown:wait'])

    teardown.resolve()
    await expect(initialization).resolves.toEqual({
      type: 'connected',
      handle: { id: 'connected' },
    })
    expect(trace).toEqual([
      'teardown:wait',
      'teardown:clear',
      'teardown:complete',
      'initialize',
    ])
  })

  test('does not clear a failed teardown or start initialization', async () => {
    const trace: string[] = []
    const failure = new Error('teardown failed')

    await expect(
      runRemoteControlInitialization(
        createDependencies(trace, {
          getPendingTeardown: () => Promise.reject(failure),
        }),
      ),
    ).rejects.toBe(failure)
    expect(trace).toEqual(['teardown:wait'])
  })

  test('stops before initialization when cancelled after teardown', async () => {
    const trace: string[] = []
    let cancelled = false
    const teardown = deferred()
    const initialization = runRemoteControlInitialization(
      createDependencies(trace, {
        getPendingTeardown: () => teardown.promise,
        isCancelled: () => cancelled,
      }),
    )

    cancelled = true
    teardown.resolve()

    await expect(initialization).resolves.toEqual({ type: 'cancelled' })
    expect(trace).toEqual([
      'teardown:wait',
      'teardown:clear',
      'teardown:complete',
    ])
  })

  test('reports and disposes a handle completed after cancellation', async () => {
    const trace: string[] = []
    let cancelled = false
    let finishInitialization!: (handle: Handle | null) => void
    const initializationResult = new Promise<Handle | null>(resolve => {
      finishInitialization = resolve
    })
    const initialization = runRemoteControlInitialization(
      createDependencies(trace, {
        isCancelled: () => cancelled,
        initialize: () => {
          trace.push('initialize:start')
          return initializationResult
        },
      }),
    )

    cancelled = true
    finishInitialization({ id: 'late' })

    await expect(initialization).resolves.toEqual({ type: 'cancelled' })
    expect(trace).toEqual([
      'initialize:start',
      'cancelled:late',
      'dispose:late',
    ])
  })

  test('reports cancellation without disposal for a null result', async () => {
    const trace: string[] = []
    let cancelled = false
    let finishInitialization!: (handle: Handle | null) => void
    const initializationResult = new Promise<Handle | null>(resolve => {
      finishInitialization = resolve
    })
    const initialization = runRemoteControlInitialization(
      createDependencies(trace, {
        isCancelled: () => cancelled,
        initialize: () => initializationResult,
      }),
    )

    cancelled = true
    finishInitialization(null)

    await expect(initialization).resolves.toEqual({ type: 'cancelled' })
    expect(trace).toEqual(['cancelled:none'])
  })

  test('propagates initializer failures', async () => {
    const initializationFailure = new Error('initialization failed')
    await expect(
      runRemoteControlInitialization(
        createDependencies([], {
          initialize: async () => {
            throw initializationFailure
          },
        }),
      ),
    ).rejects.toBe(initializationFailure)
  })

  test('does not initialize or dispose when already cancelled', async () => {
    const disposalFailure = new Error('disposal failed')
    let initialized = false
    await expect(
      runRemoteControlInitialization(
        createDependencies([], {
          isCancelled: () => true,
          initialize: async () => {
            initialized = true
            return { id: 'late' }
          },
          disposeCancelledHandle: () => {
            throw disposalFailure
          },
        }),
      ),
    ).resolves.toEqual({ type: 'cancelled' })
    expect(initialized).toBeFalse()
  })

  test('propagates cancelled-handle disposal failures', async () => {
    const disposalFailure = new Error('disposal failed')
    let cancellationChecks = 0
    await expect(
      runRemoteControlInitialization(
        createDependencies([], {
          isCancelled: () => {
            cancellationChecks += 1
            return cancellationChecks > 1
          },
          initialize: async () => ({ id: 'late' }),
          disposeCancelledHandle: () => {
            throw disposalFailure
          },
        }),
      ),
    ).rejects.toBe(disposalFailure)
  })

  test('keeps React, bridge handles, timers, runtime, and CLI out of Application', async () => {
    const source = await Bun.file(
      new URL('./runRemoteControlInitialization.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('react')
    expect(source).not.toContain('ReplBridgeHandle')
    expect(source).not.toContain('setTimeout')
    expect(source).not.toContain('hooks/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('bridge/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })

  test('keeps teardown coordination in Application and gated loading in Bootstrap', async () => {
    const [hookSource, bootstrapSource] = await Promise.all([
      Bun.file(
        new URL('../../hooks/useReplBridge.tsx', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../../bootstrap/remoteControlSession.ts', import.meta.url),
      ).text(),
    ]).then(sources =>
      sources.map(source => source.split('//# sourceMappingURL=')[0]!),
    )

    expect(hookSource).toContain('runRemoteControlInitialization({')
    expect(hookSource).toContain("if (feature('BRIDGE_MODE')) {")
    expect(bootstrapSource).toContain("if (feature('BRIDGE_MODE')) {")
    expect(bootstrapSource).toContain(
      "await import('../bridge/initReplBridge.js')",
    )
    expect(hookSource).not.toContain(
      "await import('../bridge/initReplBridge.js')",
    )
    expect(hookSource).not.toContain('await teardownPromiseRef.current')
    expect(hookSource).not.toContain('.teardown()')
    expect(hookSource).not.toContain(
      'const handle_0 = await initReplBridge(',
    )
  })
})
