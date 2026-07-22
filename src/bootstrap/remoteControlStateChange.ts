import {
  createRemoteControlStateChangeHandler,
  type RemoteControlStateChangeHandler,
} from '../application/bridge/handleRemoteControlStateChange.js'
import { buildBridgeConnectUrl } from '../bridge/bridgeStatusUtil.js'
import type { ReplBridgeHandle } from '../bridge/replBridge.js'
import { getRemoteSessionUrl } from '../constants/product.js'
import type { AppState } from '../state/AppStateStore.js'

/** Compose interactive bridge lifecycle handling with concrete URL adapters. */
export const handleInteractiveRemoteControlStateChange:
  RemoteControlStateChangeHandler<AppState, ReplBridgeHandle> =
  createRemoteControlStateChangeHandler<AppState, ReplBridgeHandle>({
    buildConnectUrl: target =>
      buildBridgeConnectUrl(target.environmentId, target.sessionIngressUrl),
    buildSessionUrl: target =>
      getRemoteSessionUrl(target.bridgeSessionId, target.sessionIngressUrl),
  })
