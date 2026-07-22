import { describe, expect, test } from 'bun:test'
import type { UUID } from 'crypto'
import type { InitBridgeOptions } from '../bridge/initReplBridge.js'
import type { ReplBridgeHandle } from '../bridge/replBridge.js'
import type {
  SDKControlRequest,
  SDKControlResponse,
} from '../entrypoints/sdk/controlTypes.js'
import type { Message } from '../types/message.js'
import {
  createHeadlessRemoteControlRuntime,
  type HeadlessRemoteControlAdapters,
  type HeadlessRemoteControlBridgeInitializer,
} from './headlessRemoteControl.js'

function message(id: string, type: string): Message {
  return { uuid: id, type } as Message
}

function messageIds(messages: Message[]): string {
  return messages.map(item => item.uuid).join(',')
}

function createHarness(options: {
  messagesAfterLoad?: Message[]
  initialize?: HeadlessRemoteControlBridgeInitializer
  teardown?: () => Promise<void>
} = {}) {
  const trace: string[] = []
  let messages: Message[] = []
  let capturedOptions: InitBridgeOptions | undefined
  let sentBinding: ((request: SDKControlRequest) => void) | undefined
  let resolvedBinding: ((requestId: string) => void) | undefined
  let initializeCalls = 0
  const connections: unknown[] = []
  const errors: unknown[] = []

  const handle: ReplBridgeHandle = {
    bridgeSessionId: 'bridge-session',
    environmentId: 'environment',
    sessionIngressUrl: 'https://ingress.example',
    writeMessages(pending) {
      trace.push(`write:${messageIds(pending)}`)
    },
    writeSdkMessages() {},
    sendControlRequest(request) {
      trace.push(`control:${request.request_id}`)
    },
    sendControlResponse() {},
    sendControlCancelRequest(requestId) {
      trace.push(`cancel:${requestId}`)
    },
    sendResult() {
      trace.push('result')
    },
    teardown: options.teardown ?? (async () => trace.push('teardown')),
  }

  const defaultInitialize: HeadlessRemoteControlBridgeInitializer =
    async bridgeOptions => {
      capturedOptions = bridgeOptions
      trace.push(`initialize:${bridgeOptions.initialMessages?.length ?? 0}`)
      return handle
    }

  const adapters: HeadlessRemoteControlAdapters = {
    async loadBridgeInitializer() {
      trace.push('load')
      if (options.messagesAfterLoad) {
        messages = options.messagesAfterLoad
      }
      const initialize = options.initialize ?? defaultInitialize
      return async bridgeOptions => {
        initializeCalls += 1
        capturedOptions = bridgeOptions
        return initialize(bridgeOptions)
      }
    },
    extractInboundMessage() {
      trace.push('extract')
      return {
        content: 'remote input',
        uuid: 'remote-uuid' as UUID,
      }
    },
    buildSessionUrl(sessionId, ingressUrl) {
      trace.push(`session-url:${sessionId}:${ingressUrl}`)
      return `session-url:${sessionId}`
    },
    buildConnectUrl(environmentId, ingressUrl) {
      trace.push(`connect-url:${environmentId}:${ingressUrl}`)
      return `connect-url:${environmentId}`
    },
  }

  const runtime = createHeadlessRemoteControlRuntime(
    {
      getMessages: () => messages,
      onInboundMessage(inbound) {
        trace.push(`inbound:${inbound.content}:${inbound.uuid}`)
      },
      controlIO: {
        injectControlResponse(response) {
          trace.push(`response:${response.request_id}`)
        },
        setOnControlRequestSent(callback) {
          trace.push(`bind-sent:${callback ? 'set' : 'clear'}`)
          sentBinding = callback
        },
        setOnControlRequestResolved(callback) {
          trace.push(`bind-resolved:${callback ? 'set' : 'clear'}`)
          resolvedBinding = callback
        },
      },
      interrupt: () => trace.push('interrupt'),
      setModel: model => trace.push(`model:${model}`),
      setMaxThinkingTokens: maxTokens => trace.push(`max:${maxTokens}`),
      publishState: (state, detail) =>
        trace.push(`state:${state}:${detail}`),
    },
    adapters,
  )

  const responder = {
    sendConnected(response: unknown) {
      trace.push('connected')
      connections.push(response)
    },
    sendDisabled() {
      trace.push('disabled')
    },
    sendError(error: unknown) {
      trace.push(`error:${String(error)}`)
      errors.push(error)
    },
  }

  return {
    runtime,
    responder,
    trace,
    handle,
    connections,
    errors,
    get capturedOptions() {
      return capturedOptions
    },
    get initializeCalls() {
      return initializeCalls
    },
    get sentBinding() {
      return sentBinding
    },
    get resolvedBinding() {
      return resolvedBinding
    },
    get messages() {
      return messages
    },
    setMessages(nextMessages: Message[]) {
      messages = nextMessages
    },
  }
}

describe('headless remote control Bootstrap composition', () => {
  test('loads before snapshotting messages and activates every handle binding in order', async () => {
    const loadedMessages = [message('loaded-user', 'user')]
    const harness = createHarness({ messagesAfterLoad: loadedMessages })
    harness.setMessages([message('before-load', 'user')])

    await harness.runtime.handleControl(true, harness.responder)

    expect(harness.capturedOptions?.initialMessages).toBe(loadedMessages)
    expect(harness.trace).toEqual([
      'load',
      'initialize:1',
      'bind-sent:set',
      'bind-resolved:set',
      'session-url:bridge-session:https://ingress.example',
      'connect-url:environment:https://ingress.example',
      'connected',
    ])
    expect(harness.connections).toEqual([
      {
        session_url: 'session-url:bridge-session',
        connect_url: 'connect-url:environment',
        environment_id: 'environment',
      },
    ])

    harness.sentBinding?.({
      type: 'control_request',
      request_id: 'permission-request',
      request: { subtype: 'permission' },
    })
    harness.resolvedBinding?.('permission-request')
    expect(harness.trace.slice(-2)).toEqual([
      'control:permission-request',
      'cancel:permission-request',
    ])
  })

  test('maps bridge callbacks and returns the latest failed-state detail', async () => {
    let bridgeOptions: InitBridgeOptions | undefined
    const harness = createHarness({
      async initialize(options) {
        bridgeOptions = options
        await options.onInboundMessage?.({} as never)
        options.onPermissionResponse?.({
          type: 'control_response',
          request_id: 'response-id',
          response: {},
        })
        options.onInterrupt?.()
        options.onSetModel?.('model')
        options.onSetMaxThinkingTokens?.(42)
        options.onStateChange?.('failed', 'first failure')
        options.onStateChange?.('failed', 'latest failure')
        return null
      },
    })

    await harness.runtime.handleControl(true, harness.responder)

    expect(bridgeOptions).toBeDefined()
    expect(harness.trace).toEqual([
      'load',
      'extract',
      'inbound:remote input:remote-uuid',
      'response:response-id',
      'interrupt',
      'model:model',
      'max:42',
      'state:failed:first failure',
      'state:failed:latest failure',
      'error:latest failure',
    ])
    expect(harness.errors).toEqual(['latest failure'])
  })

  test('forwards only headless conversation messages and completes the turn', async () => {
    const harness = createHarness()
    harness.setMessages([message('initial', 'user')])
    await harness.runtime.handleControl(true, harness.responder)
    harness.trace.length = 0
    harness.setMessages([
      message('initial', 'user'),
      message('progress', 'progress'),
      message('assistant', 'assistant'),
      message('user', 'user'),
    ])

    harness.runtime.forwardMessages()
    harness.setMessages([
      ...harness.messages,
      message('system', 'system'),
      message('final', 'assistant'),
    ])
    harness.runtime.completeTurn()

    expect(harness.trace).toEqual([
      'write:assistant,user',
      'write:final',
      'result',
    ])
  })

  test('clears bindings before teardown and initializes again after disable', async () => {
    const harness = createHarness()
    await harness.runtime.handleControl(true, harness.responder)
    harness.trace.length = 0

    await harness.runtime.handleControl(false, harness.responder)

    expect(harness.trace).toEqual([
      'bind-sent:clear',
      'bind-resolved:clear',
      'teardown',
      'disabled',
    ])

    await harness.runtime.handleControl(true, harness.responder)
    expect(harness.initializeCalls).toBe(2)
  })

  test('retains the handle and suppresses disabled output when teardown fails', async () => {
    const failure = new Error('teardown failed')
    const harness = createHarness({
      teardown: async () => {
        harness.trace.push('teardown-failed')
        throw failure
      },
    })
    await harness.runtime.handleControl(true, harness.responder)
    harness.trace.length = 0

    await expect(
      harness.runtime.handleControl(false, harness.responder),
    ).rejects.toBe(failure)
    expect(harness.trace).toEqual([
      'bind-sent:clear',
      'bind-resolved:clear',
      'teardown-failed',
    ])

    await harness.runtime.handleControl(true, harness.responder)
    expect(harness.initializeCalls).toBe(1)
    expect(harness.trace.at(-1)).toBe('connected')
  })

  test('owns concrete bridge composition outside the CLI and pure layers', async () => {
    const [source, printSource] = await Promise.all([
      Bun.file(new URL('./headlessRemoteControl.ts', import.meta.url)).text(),
      Bun.file(new URL('../cli/print.ts', import.meta.url)).text(),
    ])

    expect(source).toContain("import('../bridge/initReplBridge.js')")
    expect(source).toContain('createRemoteControlLifecycle<')
    expect(source).toContain('createRemoteControlMessageForwarder({')
    expect(source).toContain('createRemoteControlConnectionProjector({')
    expect(printSource).toContain('createHeadlessRemoteControlRuntime({')
    expect(printSource).not.toContain('ReplBridgeHandle')
    expect(printSource).not.toContain('initReplBridge')
    expect(printSource).not.toContain('extractInboundMessageFields')
    expect(printSource).not.toContain('createRemoteControlLifecycle')
    expect(printSource).not.toContain('createRemoteControlMessageForwarder')
    expect(printSource).not.toContain('createRemoteControlConnectionProjector')
    expect(printSource).not.toContain('setOnControlRequestSent(')
    expect(printSource).not.toContain('setOnControlRequestResolved(')
  })
})
