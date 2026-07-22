import {
  projectRemoteControlSessionState,
  type RemoteControlSessionState,
} from '../../domain/session/remoteControlState.js'
import type { RemoteControlLifecycleState } from './handleRemoteControlStateChange.js'
import type { RemoteControlPermissionModeResult } from './handleRemoteControlPermissionMode.js'

export type RemoteControlBridgeInitializationOptions<
  Message,
  Mode extends string,
> = Readonly<{
  outboundOnly: boolean
  tags: string[] | undefined
  onInboundMessage(message: unknown): void | Promise<void>
  onPermissionResponse(response: unknown): void
  onInterrupt(): void
  onSetModel(model: string | undefined): void
  onSetMaxThinkingTokens(maxTokens: number | null): void
  onSetPermissionMode(mode: Mode): RemoteControlPermissionModeResult
  onStateChange(
    state: RemoteControlLifecycleState,
    detail: string | undefined,
  ): void
  initialMessages: Message[] | undefined
  getMessages(): Message[]
  previouslyFlushedUUIDs: Set<string>
  initialName: string | undefined
}>

export type RemoteControlBridgeInitializationRequest<
  Message,
  Mode extends string,
> = Readonly<{
  createOptions(
    perpetual: boolean,
  ): RemoteControlBridgeInitializationOptions<Message, Mode>
}>

export type RemoteControlInitializedBridge<Handle> = Readonly<{
  handle: Handle
  perpetual: boolean
  shouldShowAppUpgradeMessage(): Promise<boolean>
}>

export type RemoteControlSessionActivationRequest<
  State,
  Message,
  Handle,
  PermissionCallbacks,
> = Readonly<{
  session: RemoteControlInitializedBridge<Handle>
  outboundOnly: boolean
  initialMessageCount: number
  isCancelled(): boolean
  setCurrentHandle(handle: Handle): void
  recordSuccess(): void
  markMessagesForwarded(messageCount: number): void
  createPermissionCallbacks(handle: Handle): PermissionCallbacks
  updateState(updater: (state: State) => State): void
  updateMessages(updater: (messages: Message[]) => Message[]): void
}>

export type RemoteControlSessionCleanupRequest<State, Handle> = Readonly<{
  getCurrentHandle(): Handle | null
  setCurrentHandle(handle: null): void
  setPendingTeardown(teardown: Promise<void>): void
  clearFailureDismiss(): void
  updateState(updater: (state: State) => State): void
  resetMessageForwarder(): void
}>

export type RemoteControlSessionRuntime<
  State,
  Message,
  Handle,
  PermissionCallbacks,
  Mode extends string,
> = Readonly<{
  initializeBridge(
    request: RemoteControlBridgeInitializationRequest<Message, Mode>,
  ): Promise<RemoteControlInitializedBridge<Handle> | null>
  activate(
    request: RemoteControlSessionActivationRequest<
      State,
      Message,
      Handle,
      PermissionCallbacks
    >,
  ): Promise<void>
  cleanup(request: RemoteControlSessionCleanupRequest<State, Handle>): void
  disposeCancelledHandle(handle: Handle): void
  onWaitingForTeardown(): void
  onPendingTeardownComplete(): void
  onInitializationCancelled(handle: Handle | null): void
}>

export type RemoteControlSessionRuntimeDependencies<
  Message,
  Handle,
  Mode extends string,
> = Readonly<{
  initializeBridge(
    request: RemoteControlBridgeInitializationRequest<Message, Mode>,
  ): Promise<RemoteControlInitializedBridge<Handle> | null>
  setSharedHandle(handle: Handle | null): void
  teardownHandle(handle: Handle): Promise<void>
  buildSessionUrl(handle: Handle): string
  buildConnectUrl(handle: Handle): string
  createStatusMessage(sessionUrl: string, detail: string | undefined): Message
  upgradeNudge: string
  onMirrorInitialized(handle: Handle): void
  onInteractiveInitialized(handle: Handle): void
  onCleanup(handle: Handle): void
  onWaitingForTeardown(): void
  onPendingTeardownComplete(): void
  onInitializationCancelled(handle: Handle | null): void
}>

/** Coordinate successful bridge activation and effect cleanup over ports. */
export function createRemoteControlSessionRuntime<
  State extends RemoteControlSessionState<PermissionCallbacks>,
  Message,
  Handle extends {
    bridgeSessionId: string
    environmentId: string
  },
  PermissionCallbacks,
  Mode extends string,
>(
  dependencies: RemoteControlSessionRuntimeDependencies<Message, Handle, Mode>,
): RemoteControlSessionRuntime<
  State,
  Message,
  Handle,
  PermissionCallbacks,
  Mode
> {
  return {
    initializeBridge: dependencies.initializeBridge,
    async activate(request) {
      const { handle, perpetual, shouldShowAppUpgradeMessage } = request.session
      request.setCurrentHandle(handle)
      dependencies.setSharedHandle(handle)
      request.recordSuccess()
      request.markMessagesForwarded(request.initialMessageCount)

      if (request.outboundOnly) {
        request.updateState(state =>
          projectRemoteControlSessionState(state, {
            type: 'activate-outbound',
            sessionId: handle.bridgeSessionId,
          }),
        )
        dependencies.onMirrorInitialized(handle)
        return
      }

      const permissionCallbacks = request.createPermissionCallbacks(handle)
      request.updateState(state =>
        projectRemoteControlSessionState(state, {
          type: 'set-permission-callbacks',
          callbacks: permissionCallbacks,
        }),
      )
      const sessionUrl = dependencies.buildSessionUrl(handle)
      const connectUrl =
        handle.environmentId !== ''
          ? dependencies.buildConnectUrl(handle)
          : undefined
      request.updateState(state =>
        projectRemoteControlSessionState(state, {
          type: 'activate-interactive',
          sessionUrl,
          connectUrl,
          environmentId: handle.environmentId,
          sessionId: handle.bridgeSessionId,
        }),
      )

      const upgradeNudge = !perpetual
        ? await shouldShowAppUpgradeMessage().catch(() => false)
        : false
      if (request.isCancelled()) return
      request.updateMessages(messages => [
        ...messages,
        dependencies.createStatusMessage(
          sessionUrl,
          upgradeNudge ? dependencies.upgradeNudge : undefined,
        ),
      ])
      dependencies.onInteractiveInitialized(handle)
    },
    cleanup(request) {
      request.clearFailureDismiss()
      const handle = request.getCurrentHandle()
      if (handle) {
        dependencies.onCleanup(handle)
        request.setPendingTeardown(dependencies.teardownHandle(handle))
        request.setCurrentHandle(null)
        dependencies.setSharedHandle(null)
      }
      request.updateState(state =>
        projectRemoteControlSessionState(state, { type: 'cleanup' }),
      )
      request.resetMessageForwarder()
    },
    disposeCancelledHandle(handle) {
      void dependencies.teardownHandle(handle)
    },
    onWaitingForTeardown: dependencies.onWaitingForTeardown,
    onPendingTeardownComplete: dependencies.onPendingTeardownComplete,
    onInitializationCancelled: dependencies.onInitializationCancelled,
  }
}
