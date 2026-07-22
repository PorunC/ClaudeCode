import { createRemoteControlPermissionResponseRouter } from '../application/bridge/remoteControlPermissionResponseRouter.js'
import type { RemoteControlPermissionRuntimeFactory } from '../application/ports/remoteControlPermissions.js'
import type { BridgePermissionCallbacks } from '../bridge/bridgePermissionCallbacks.js'
import type { ReplBridgeHandle } from '../bridge/replBridge.js'
import {
  createRemoteControlPermissionTransport,
  type RemoteControlPermissionResponse,
} from '../infrastructure/bridge/remoteControlPermissionTransport.js'
import { logForDebugging } from '../utils/debug.js'

/** Compose interactive remote-control permission routing and SDK transport. */
export const createInteractiveRemoteControlPermissionRuntime:
  RemoteControlPermissionRuntimeFactory<
    ReplBridgeHandle,
    BridgePermissionCallbacks
  > = () => {
    const responseRouter =
      createRemoteControlPermissionResponseRouter<RemoteControlPermissionResponse>({
        onMissingHandler(requestId) {
          logForDebugging(
            `[bridge:repl] No handler for control_response request_id=${requestId}`,
          )
        },
      })
    const transport = createRemoteControlPermissionTransport({
      responseRouter,
    })

    return {
      handleResponse: transport.handleResponse,
      createCallbacks(handle) {
        return transport.createCallbacks(handle) as BridgePermissionCallbacks
      },
    }
  }
