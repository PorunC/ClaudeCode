import type { RemoteControlPermissionResponseRouter } from '../../application/bridge/remoteControlPermissionResponseRouter.js'
import type { RemoteControlPermissionRuntime } from '../../application/ports/remoteControlPermissions.js'
import type {
  SDKControlRequest,
  SDKControlResponse,
} from '../../entrypoints/sdk/controlTypes.js'

export type RemoteControlPermissionResponse = Readonly<{
  behavior: 'allow' | 'deny'
  updatedInput?: Record<string, unknown>
  message?: string
}>

export type RemoteControlPermissionCallbacks = Readonly<{
  sendRequest(
    requestId: string,
    toolName: string,
    input: Record<string, unknown>,
    toolUseId: string,
    description: string,
    permissionSuggestions?: readonly unknown[],
    blockedPath?: string,
  ): void
  sendResponse(
    requestId: string,
    response: RemoteControlPermissionResponse,
  ): void
  cancelRequest(requestId: string): void
  onResponse(
    requestId: string,
    handler: (response: RemoteControlPermissionResponse) => void,
  ): () => void
}>

export type RemoteControlPermissionTransportHandle = Readonly<{
  sendControlRequest(request: SDKControlRequest): void
  sendControlResponse(response: SDKControlResponse): void
  sendControlCancelRequest(requestId: string): void
}>

export type RemoteControlPermissionTransport =
  RemoteControlPermissionRuntime<
    RemoteControlPermissionTransportHandle,
    RemoteControlPermissionCallbacks
  >

export type RemoteControlPermissionTransportDependencies = Readonly<{
  responseRouter: RemoteControlPermissionResponseRouter<RemoteControlPermissionResponse>
}>

function isRemoteControlPermissionResponse(
  value: unknown,
): value is RemoteControlPermissionResponse {
  if (!value || typeof value !== 'object') return false
  return (
    'behavior' in value &&
    (value.behavior === 'allow' || value.behavior === 'deny')
  )
}

/** Adapt bridge permission callbacks to the SDK control wire protocol. */
export function createRemoteControlPermissionTransport(
  dependencies: RemoteControlPermissionTransportDependencies,
): RemoteControlPermissionTransport {
  return {
    handleResponse(message) {
      const controlResponse = message as SDKControlResponse
      const requestId = controlResponse.response?.request_id
      if (!requestId) return

      dependencies.responseRouter.dispatch(requestId as string, () => {
        const inner = controlResponse.response
        if (
          inner.subtype === 'success' &&
          inner.response &&
          isRemoteControlPermissionResponse(inner.response)
        ) {
          return inner.response
        }
        return undefined
      })
    },
    createCallbacks(handle) {
      return {
        sendRequest(
          requestId,
          toolName,
          input,
          toolUseId,
          description,
          permissionSuggestions,
          blockedPath,
        ) {
          handle.sendControlRequest({
            type: 'control_request',
            request_id: requestId,
            request: {
              subtype: 'can_use_tool',
              tool_name: toolName,
              input,
              tool_use_id: toolUseId,
              description,
              ...(permissionSuggestions
                ? { permission_suggestions: permissionSuggestions }
                : {}),
              ...(blockedPath ? { blocked_path: blockedPath } : {}),
            },
          })
        },
        sendResponse(requestId, response) {
          const payload: Record<string, unknown> = { ...response }
          handle.sendControlResponse({
            type: 'control_response',
            response: {
              subtype: 'success',
              request_id: requestId,
              response: payload,
            },
          })
        },
        cancelRequest(requestId) {
          handle.sendControlCancelRequest(requestId)
        },
        onResponse(requestId, handler) {
          return dependencies.responseRouter.register(requestId, handler)
        },
      }
    },
  }
}
