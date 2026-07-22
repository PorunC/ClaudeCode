import { feature } from 'bun:bundle'
import {
  createRemoteControlSessionRuntime,
  type RemoteControlBridgeInitializationRequest,
  type RemoteControlInitializedBridge,
  type RemoteControlSessionRuntime,
} from '../application/bridge/remoteControlSessionLifecycle.js'
import { buildBridgeConnectUrl } from '../bridge/bridgeStatusUtil.js'
import type { InitBridgeOptions } from '../bridge/initReplBridge.js'
import type { ReplBridgeHandle } from '../bridge/replBridge.js'
import { setReplBridgeHandle } from '../bridge/replBridgeHandle.js'
import { getRemoteSessionUrl } from '../constants/product.js'
import { createBridgeStatusMessage } from '../infrastructure/messages/createSystemMessage.js'
import type { AppState } from '../state/AppStateStore.js'
import type { Message } from '../types/message.js'
import type { PermissionMode } from '../types/permissions.js'
import type { BridgePermissionCallbacks } from '../bridge/bridgePermissionCallbacks.js'
import { logForDebugging } from '../utils/debug.js'

const UPGRADE_NUDGE =
  'Please upgrade to the latest version of the Claude mobile app to see your Remote Control sessions.'

async function initializeInteractiveRemoteControlBridge(
  request: RemoteControlBridgeInitializationRequest<Message, PermissionMode>,
): Promise<RemoteControlInitializedBridge<ReplBridgeHandle> | null> {
  // Positive compile-time guard is required to eliminate both dynamic imports.
  if (feature('BRIDGE_MODE')) {
    const { initReplBridge } = await import('../bridge/initReplBridge.js')
    const { shouldShowAppUpgradeMessage } = await import(
      '../bridge/envLessBridgeConfig.js'
    )
    let perpetual = false
    if (feature('KAIROS')) {
      const { isAssistantMode } = await import('../assistant/index.js')
      perpetual = isAssistantMode()
    }

    const options: InitBridgeOptions = {
      ...request.createOptions(perpetual),
      perpetual,
    }
    const handle = await initReplBridge(options)
    return handle
      ? { handle, perpetual, shouldShowAppUpgradeMessage }
      : null
  }
  return null
}

/** Compose bridge loading, activation, teardown, URLs, messages, and logging. */
export const interactiveRemoteControlSessionRuntime:
  RemoteControlSessionRuntime<
    AppState,
    Message,
    ReplBridgeHandle,
    BridgePermissionCallbacks,
    PermissionMode
  > = createRemoteControlSessionRuntime({
    initializeBridge: initializeInteractiveRemoteControlBridge,
    setSharedHandle: setReplBridgeHandle,
    teardownHandle: handle => handle.teardown(),
    buildSessionUrl: handle =>
      getRemoteSessionUrl(handle.bridgeSessionId, handle.sessionIngressUrl),
    buildConnectUrl: handle =>
      buildBridgeConnectUrl(handle.environmentId, handle.sessionIngressUrl),
    createStatusMessage: createBridgeStatusMessage,
    upgradeNudge: UPGRADE_NUDGE,
    onMirrorInitialized(handle) {
      logForDebugging(
        `[bridge:repl] Mirror initialized, session=${handle.bridgeSessionId}`,
      )
    },
    onInteractiveInitialized(handle) {
      logForDebugging(
        `[bridge:repl] Hook initialized, session=${handle.bridgeSessionId}`,
      )
    },
    onCleanup(handle) {
      logForDebugging(
        `[bridge:repl] Hook cleanup: starting teardown for env=${handle.environmentId} session=${handle.bridgeSessionId}`,
      )
    },
    onWaitingForTeardown() {
      logForDebugging(
        '[bridge:repl] Hook: waiting for previous teardown to complete before re-init',
      )
    },
    onPendingTeardownComplete() {
      logForDebugging(
        '[bridge:repl] Hook: previous teardown complete, proceeding with re-init',
      )
    },
    onInitializationCancelled(handle) {
      logForDebugging(
        `[bridge:repl] Hook: init cancelled during flight, tearing down${handle ? ` env=${handle.environmentId}` : ''}`,
      )
    },
  })
