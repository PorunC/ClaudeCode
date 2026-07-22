import type {
  RemoteControlSystemInitMetadata,
  RemoteControlSystemInitCommand,
  RemoteControlSystemInitAgent,
} from '../../application/bridge/publishRemoteControlSystemInit.js'
import type { ReplBridgeHandle } from '../../bridge/replBridge.js'
import type {
  PermissionMode as SdkPermissionMode,
  SDKMessage,
} from '../../entrypoints/agentSdkTypes.js'
import {
  buildSystemInitMessage,
  type SystemInitInputs,
} from '../../utils/messages/systemInit.js'

export function buildRemoteControlSystemInitMessage(
  metadata: RemoteControlSystemInitMetadata<
    RemoteControlSystemInitCommand,
    RemoteControlSystemInitAgent,
    RemoteControlSystemInitCommand
  >,
): SDKMessage {
  return buildSystemInitMessage({
    ...metadata,
    permissionMode: metadata.permissionMode as SdkPermissionMode,
  } satisfies SystemInitInputs)
}

export function sendRemoteControlSystemInitMessage(
  handle: ReplBridgeHandle,
  message: SDKMessage,
): void {
  handle.writeSdkMessages([message])
}
