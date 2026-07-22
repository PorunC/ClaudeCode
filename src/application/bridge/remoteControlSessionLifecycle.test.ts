import { describe, expect, test } from 'bun:test'
import {
  createRemoteControlSessionRuntime,
  type RemoteControlInitializedBridge,
  type RemoteControlSessionActivationRequest,
  type RemoteControlSessionRuntimeDependencies,
} from './remoteControlSessionLifecycle.js'

type TestCallbacks = Readonly<{ id: string }>
type TestHandle = Readonly<{
  bridgeSessionId: string
  environmentId: string
}>
type TestMessage = Readonly<{ text: string; detail?: string }>
type TestMode = 'default' | 'plan'
type TestState = Readonly<{
  replBridgeConnected: boolean
  replBridgeSessionActive: boolean
  replBridgeReconnecting: boolean
  replBridgeConnectUrl: string | undefined
  replBridgeSessionUrl: string | undefined
  replBridgeEnvironmentId: string | undefined
  replBridgeSessionId: string | undefined
  replBridgeError: string | undefined
  replBridgePermissionCallbacks?: TestCallbacks
  retained: string
}>

function state(overrides: Partial<TestState> = {}): TestState {
  return {
    replBridgeConnected: false,
    replBridgeSessionActive: false,
    replBridgeReconnecting: false,
    replBridgeConnectUrl: undefined,
    replBridgeSessionUrl: undefined,
    replBridgeEnvironmentId: undefined,
    replBridgeSessionId: undefined,
    replBridgeError: undefined,
    replBridgePermissionCallbacks: undefined,
    retained: 'value',
    ...overrides,
  }
}

function handle(
  overrides: Partial<TestHandle> = {},
): TestHandle {
  return {
    bridgeSessionId: 'session-id',
    environmentId: 'environment-id',
    ...overrides,
  }
}

function createHarness(
  dependencyOverrides: Partial<
    RemoteControlSessionRuntimeDependencies<
      TestMessage,
      TestHandle,
      TestMode
    >
  > = {},
) {
  const trace: string[] = []
  let currentState = state()
  let currentMessages: TestMessage[] = [{ text: 'existing' }]
  let currentHandle: TestHandle | null = null
  let sharedHandle: TestHandle | null = null
  let pendingTeardown: Promise<void> | undefined
  const dependencies: RemoteControlSessionRuntimeDependencies<
    TestMessage,
    TestHandle,
    TestMode
  > = {
    async initializeBridge(request) {
      trace.push('initialize')
      const options = request.createOptions(false)
      trace.push(`options:${options.initialName ?? 'none'}`)
      return {
        handle: handle(),
        perpetual: false,
        shouldShowAppUpgradeMessage: async () => false,
      }
    },
    setSharedHandle(value) {
      trace.push(`shared:${value?.bridgeSessionId ?? 'none'}`)
      sharedHandle = value
    },
    teardownHandle(value) {
      trace.push(`teardown:${value.bridgeSessionId}`)
      return Promise.resolve()
    },
    buildSessionUrl(value) {
      trace.push(`session-url:${value.bridgeSessionId}`)
      return `https://session/${value.bridgeSessionId}`
    },
    buildConnectUrl(value) {
      trace.push(`connect-url:${value.environmentId}`)
      return `https://connect/${value.environmentId}`
    },
    createStatusMessage(sessionUrl, detail) {
      trace.push(`status:${sessionUrl}:${detail ?? 'none'}`)
      return { text: sessionUrl, detail }
    },
    upgradeNudge: 'upgrade nudge',
    onMirrorInitialized(value) {
      trace.push(`mirror:${value.bridgeSessionId}`)
    },
    onInteractiveInitialized(value) {
      trace.push(`interactive:${value.bridgeSessionId}`)
    },
    onCleanup(value) {
      trace.push(`cleanup:${value.bridgeSessionId}`)
    },
    onWaitingForTeardown() {
      trace.push('lifecycle:waiting')
    },
    onPendingTeardownComplete() {
      trace.push('lifecycle:complete')
    },
    onInitializationCancelled(value) {
      trace.push(`lifecycle:cancelled:${value?.bridgeSessionId ?? 'none'}`)
    },
    ...dependencyOverrides,
  }
  const runtime = createRemoteControlSessionRuntime<
    TestState,
    TestMessage,
    TestHandle,
    TestCallbacks,
    TestMode
  >(dependencies)

  function activationRequest(
    session: RemoteControlInitializedBridge<TestHandle>,
    overrides: Partial<
      RemoteControlSessionActivationRequest<
        TestState,
        TestMessage,
        TestHandle,
        TestCallbacks
      >
    > = {},
  ): RemoteControlSessionActivationRequest<
    TestState,
    TestMessage,
    TestHandle,
    TestCallbacks
  > {
    return {
      session,
      outboundOnly: false,
      initialMessageCount: 2,
      isCancelled: () => false,
      setCurrentHandle(value) {
        trace.push(`current:${value.bridgeSessionId}`)
        currentHandle = value
      },
      recordSuccess() {
        trace.push('success')
      },
      markMessagesForwarded(count) {
        trace.push(`forwarded:${count}`)
      },
      createPermissionCallbacks(value) {
        trace.push(`callbacks:${value.bridgeSessionId}`)
        return { id: `callbacks:${value.bridgeSessionId}` }
      },
      updateState(updater) {
        trace.push('state:update')
        currentState = updater(currentState)
      },
      updateMessages(updater) {
        trace.push('messages:update')
        currentMessages = updater(currentMessages)
      },
      ...overrides,
    }
  }

  return {
    runtime,
    trace,
    activationRequest,
    get state() {
      return currentState
    },
    setState(value: TestState) {
      currentState = value
    },
    get messages() {
      return currentMessages
    },
    get currentHandle() {
      return currentHandle
    },
    setCurrentHandle(value: TestHandle | null) {
      currentHandle = value
    },
    get sharedHandle() {
      return sharedHandle
    },
    get pendingTeardown() {
      return pendingTeardown
    },
    cleanupRequest() {
      return {
        getCurrentHandle() {
          trace.push(`current:get:${currentHandle?.bridgeSessionId ?? 'none'}`)
          return currentHandle
        },
        setCurrentHandle(value: null) {
          trace.push('current:none')
          currentHandle = value
        },
        setPendingTeardown(value: Promise<void>) {
          trace.push('teardown:pending')
          pendingTeardown = value
        },
        clearFailureDismiss() {
          trace.push('failure:clear')
        },
        updateState(updater: (value: TestState) => TestState) {
          trace.push('state:update')
          currentState = updater(currentState)
        },
        resetMessageForwarder() {
          trace.push('forwarder:reset')
        },
      }
    },
  }
}

function session(
  trace: string[],
  overrides: Partial<RemoteControlInitializedBridge<TestHandle>> = {},
): RemoteControlInitializedBridge<TestHandle> {
  return {
    handle: handle(),
    perpetual: false,
    async shouldShowAppUpgradeMessage() {
      trace.push('upgrade:query')
      return true
    },
    ...overrides,
  }
}

describe('remote control session lifecycle Application flow', () => {
  test('delegates bridge initialization through its explicit port', async () => {
    const harness = createHarness()

    const initialized = await harness.runtime.initializeBridge({
      createOptions: perpetual => ({
        outboundOnly: false,
        tags: undefined,
        onInboundMessage: () => {},
        onPermissionResponse: () => {},
        onInterrupt: () => {},
        onSetModel: () => {},
        onSetMaxThinkingTokens: () => {},
        onSetPermissionMode: () => ({ ok: true }),
        onStateChange: () => {},
        initialMessages: undefined,
        getMessages: () => [],
        previouslyFlushedUUIDs: new Set(),
        initialName: perpetual ? 'perpetual' : 'ordinary',
      }),
    })

    expect(initialized?.handle.bridgeSessionId).toBe('session-id')
    expect(harness.trace).toEqual(['initialize', 'options:ordinary'])
  })

  test('activates outbound sessions in the established order', async () => {
    const harness = createHarness()

    await harness.runtime.activate(
      harness.activationRequest(session(harness.trace), {
        outboundOnly: true,
      }),
    )

    expect(harness.trace).toEqual([
      'current:session-id',
      'shared:session-id',
      'success',
      'forwarded:2',
      'state:update',
      'mirror:session-id',
    ])
    expect(harness.currentHandle).toEqual(handle())
    expect(harness.sharedHandle).toEqual(handle())
    expect(harness.state).toEqual(
      state({
        replBridgeConnected: true,
        replBridgeSessionId: 'session-id',
      }),
    )
    expect(harness.messages).toEqual([{ text: 'existing' }])
  })

  test('activates interactive sessions and appends the upgrade nudge in order', async () => {
    const harness = createHarness()

    await harness.runtime.activate(
      harness.activationRequest(session(harness.trace)),
    )

    expect(harness.trace).toEqual([
      'current:session-id',
      'shared:session-id',
      'success',
      'forwarded:2',
      'callbacks:session-id',
      'state:update',
      'session-url:session-id',
      'connect-url:environment-id',
      'state:update',
      'upgrade:query',
      'messages:update',
      'status:https://session/session-id:upgrade nudge',
      'interactive:session-id',
    ])
    expect(harness.state).toEqual(
      state({
        replBridgeConnected: true,
        replBridgeConnectUrl: 'https://connect/environment-id',
        replBridgeSessionUrl: 'https://session/session-id',
        replBridgeEnvironmentId: 'environment-id',
        replBridgeSessionId: 'session-id',
        replBridgePermissionCallbacks: { id: 'callbacks:session-id' },
      }),
    )
    expect(harness.messages).toEqual([
      { text: 'existing' },
      {
        text: 'https://session/session-id',
        detail: 'upgrade nudge',
      },
    ])
  })

  test('skips the upgrade query for perpetual sessions', async () => {
    const harness = createHarness()

    await harness.runtime.activate(
      harness.activationRequest(
        session(harness.trace, { perpetual: true }),
      ),
    )

    expect(harness.trace).not.toContain('upgrade:query')
    expect(harness.trace).toContain(
      'status:https://session/session-id:none',
    )
  })

  test('treats an upgrade-query rejection as no nudge', async () => {
    const harness = createHarness()

    await expect(
      harness.runtime.activate(
        harness.activationRequest(
          session(harness.trace, {
            async shouldShowAppUpgradeMessage() {
              harness.trace.push('upgrade:reject')
              throw new Error('cosmetic lookup failed')
            },
          }),
        ),
      ),
    ).resolves.toBeUndefined()

    expect(harness.trace).toContain('upgrade:reject')
    expect(harness.trace).toContain(
      'status:https://session/session-id:none',
    )
  })

  test('suppresses status output when cancelled during the upgrade query', async () => {
    const harness = createHarness()

    await harness.runtime.activate(
      harness.activationRequest(session(harness.trace), {
        isCancelled: () => true,
      }),
    )

    expect(harness.trace).toContain('upgrade:query')
    expect(harness.trace).not.toContain('messages:update')
    expect(harness.trace).not.toContain('interactive:session-id')
    expect(harness.messages).toEqual([{ text: 'existing' }])
  })

  test('preserves env-less connect URL behavior', async () => {
    const harness = createHarness()
    harness.setState(state({ replBridgeConnectUrl: 'retained connect' }))

    await harness.runtime.activate(
      harness.activationRequest(
        session(harness.trace, { handle: handle({ environmentId: '' }) }),
      ),
    )

    expect(harness.trace).not.toContain('connect-url:')
    expect(harness.state.replBridgeConnectUrl).toBe('retained connect')
    expect(harness.state.replBridgeEnvironmentId).toBe('')
  })

  test('cleans up a live handle in the established order', () => {
    const harness = createHarness()
    harness.setCurrentHandle(handle())
    harness.setState(
      state({
        replBridgeConnected: true,
        replBridgeSessionActive: true,
        replBridgeSessionId: 'session-id',
      }),
    )

    harness.runtime.cleanup(harness.cleanupRequest())

    expect(harness.trace).toEqual([
      'failure:clear',
      'current:get:session-id',
      'cleanup:session-id',
      'teardown:session-id',
      'teardown:pending',
      'current:none',
      'shared:none',
      'state:update',
      'forwarder:reset',
    ])
    expect(harness.currentHandle).toBeNull()
    expect(harness.sharedHandle).toBeNull()
    expect(harness.pendingTeardown).toBeInstanceOf(Promise)
    expect(harness.state.replBridgeConnected).toBeFalse()
    expect(harness.state.replBridgeSessionId).toBeUndefined()
  })

  test('cleans local state without touching shared state when no handle exists', () => {
    const harness = createHarness()
    const initial = state()
    harness.setState(initial)

    harness.runtime.cleanup(harness.cleanupRequest())

    expect(harness.trace).toEqual([
      'failure:clear',
      'current:get:none',
      'state:update',
      'forwarder:reset',
    ])
    expect(harness.state).toBe(initial)
    expect(harness.pendingTeardown).toBeUndefined()
  })

  test('routes disposal and lifecycle logging through injected ports', () => {
    const harness = createHarness()
    const active = handle()

    harness.runtime.disposeCancelledHandle(active)
    harness.runtime.onWaitingForTeardown()
    harness.runtime.onPendingTeardownComplete()
    harness.runtime.onInitializationCancelled(active)
    harness.runtime.onInitializationCancelled(null)

    expect(harness.trace).toEqual([
      'teardown:session-id',
      'lifecycle:waiting',
      'lifecycle:complete',
      'lifecycle:cancelled:session-id',
      'lifecycle:cancelled:none',
    ])
  })

  test('depends only on Domain state and explicit ports', async () => {
    const source = await Bun.file(
      new URL('./remoteControlSessionLifecycle.ts', import.meta.url),
    ).text()

    expect(source).toContain(
      "from '../../domain/session/remoteControlState.js'",
    )
    expect(source).not.toContain('react')
    expect(source).not.toContain('hooks/')
    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('initReplBridge')
    expect(source).not.toContain('setReplBridgeHandle')
    expect(source).not.toContain('buildBridgeConnectUrl')
    expect(source).not.toContain('getRemoteSessionUrl')
    expect(source).not.toContain('createBridgeStatusMessage')
    expect(source).not.toContain('logForDebugging')
    expect(source).not.toContain('feature(')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
