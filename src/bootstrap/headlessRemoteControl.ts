import {
  createRemoteControlMessageForwarder,
  type RemoteControlMessageForwarder,
} from '../application/bridge/remoteControlMessageForwarder.js'
import {
  createRemoteControlLifecycle,
  type RemoteControlLifecycle,
} from '../application/bridge/runRemoteControlLifecycle.js'
import { buildBridgeConnectUrl } from '../bridge/bridgeStatusUtil.js'
import { extractInboundMessageFields } from '../bridge/inboundMessages.js'
import type { InitBridgeOptions } from '../bridge/initReplBridge.js'
import type {
  BridgeState,
  ReplBridgeHandle,
} from '../bridge/replBridge.js'
import { getRemoteSessionUrl } from '../constants/product.js'
import type { SDKMessage } from '../entrypoints/agentSdkTypes.js'
import type {
  SDKControlRequest,
  SDKControlResponse,
} from '../entrypoints/sdk/controlTypes.js'
import {
  createRemoteControlConnectionProjector,
  type RemoteControlConnectionResponse,
} from '../presentation/bridge/remoteControlConnection.js'
import type { Message } from '../types/message.js'

export type HeadlessRemoteControlInboundMessage = NonNullable<
  ReturnType<typeof extractInboundMessageFields>
>

export type HeadlessRemoteControlDependencies = Readonly<{
  getMessages(): Message[]
  onInboundMessage(message: HeadlessRemoteControlInboundMessage): void
  controlIO: HeadlessRemoteControlIO
  interrupt(): void
  setModel(model: string | undefined): void
  setMaxThinkingTokens(maxTokens: number | null): void
  publishState(state: BridgeState, detail: string | undefined): void
}>

export type HeadlessRemoteControlIO = Readonly<{
  injectControlResponse(response: SDKControlResponse): void
  setOnControlRequestSent(
    callback: ((request: SDKControlRequest) => void) | undefined,
  ): void
  setOnControlRequestResolved(
    callback: ((requestId: string) => void) | undefined,
  ): void
}>

export type HeadlessRemoteControlBridgeInitializer = (
  options: InitBridgeOptions,
) => Promise<ReplBridgeHandle | null>

export type HeadlessRemoteControlAdapters = Readonly<{
  loadBridgeInitializer(): Promise<HeadlessRemoteControlBridgeInitializer>
  extractInboundMessage(
    message: SDKMessage,
  ): HeadlessRemoteControlInboundMessage | undefined
  buildSessionUrl(sessionId: string, ingressUrl: string): string
  buildConnectUrl(environmentId: string, ingressUrl: string): string
}>

export type HeadlessRemoteControlRuntime = Readonly<{
  handleControl: RemoteControlLifecycle<RemoteControlConnectionResponse>
  forwardMessages: RemoteControlMessageForwarder['forwardMessages']
  completeTurn: RemoteControlMessageForwarder['completeTurn']
}>

const productionAdapters: HeadlessRemoteControlAdapters = {
  async loadBridgeInitializer() {
    const { initReplBridge } = await import('../bridge/initReplBridge.js')
    return initReplBridge
  },
  extractInboundMessage: extractInboundMessageFields,
  buildSessionUrl: getRemoteSessionUrl,
  buildConnectUrl: buildBridgeConnectUrl,
}

/** Bind headless CLI ports to the remote-control Application flows. */
export function createHeadlessRemoteControlRuntime(
  dependencies: HeadlessRemoteControlDependencies,
  adapters: HeadlessRemoteControlAdapters = productionAdapters,
): HeadlessRemoteControlRuntime {
  let bridgeHandle: ReplBridgeHandle | null = null

  const messageForwarder = createRemoteControlMessageForwarder({
    getHandle: () => bridgeHandle,
    getMessages: dependencies.getMessages,
    isForwardable: message =>
      message.type === 'user' || message.type === 'assistant',
    writeMessages: (handle, messages) => handle.writeMessages(messages),
    sendResult: handle => handle.sendResult(),
  })

  const projectConnection = createRemoteControlConnectionProjector({
    buildSessionUrl: adapters.buildSessionUrl,
    buildConnectUrl: adapters.buildConnectUrl,
  })

  const handleControl = createRemoteControlLifecycle<
    ReplBridgeHandle,
    RemoteControlConnectionResponse
  >({
    getHandle: () => bridgeHandle,
    initializeBridge: async reportFailure => {
      const initializeBridge = await adapters.loadBridgeInitializer()
      const messages = dependencies.getMessages()
      return initializeBridge({
        onInboundMessage(message) {
          const inbound = adapters.extractInboundMessage(message)
          if (inbound) dependencies.onInboundMessage(inbound)
        },
        onPermissionResponse: response =>
          dependencies.controlIO.injectControlResponse(response),
        onInterrupt: dependencies.interrupt,
        onSetModel: dependencies.setModel,
        onSetMaxThinkingTokens: dependencies.setMaxThinkingTokens,
        onStateChange(state, detail) {
          if (state === 'failed') {
            reportFailure(detail)
          }
          dependencies.publishState(state, detail)
        },
        initialMessages: messages.length > 0 ? messages : undefined,
      })
    },
    activateHandle(handle) {
      bridgeHandle = handle
      messageForwarder.markCurrentMessagesForwarded()
      dependencies.controlIO.setOnControlRequestSent(request => {
        handle.sendControlRequest(request)
      })
      dependencies.controlIO.setOnControlRequestResolved(requestId => {
        handle.sendControlCancelRequest(requestId)
      })
    },
    async deactivateHandle(handle) {
      dependencies.controlIO.setOnControlRequestSent(undefined)
      dependencies.controlIO.setOnControlRequestResolved(undefined)
      await handle.teardown()
      bridgeHandle = null
    },
    projectConnection,
    defaultInitializationError: 'Remote Control initialization failed',
  })

  return {
    handleControl,
    forwardMessages: messageForwarder.forwardMessages,
    completeTurn: messageForwarder.completeTurn,
  }
}
