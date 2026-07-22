export type RemoteControlConnectionState = Readonly<{
  replBridgeConnected: boolean
  replBridgeSessionActive: boolean
  replBridgeReconnecting: boolean
  replBridgeConnectUrl: string | undefined
  replBridgeSessionUrl: string | undefined
  replBridgeEnvironmentId: string | undefined
  replBridgeSessionId: string | undefined
  replBridgeError: string | undefined
}>

export type RemoteControlReadyConnection = Readonly<{
  connectUrl: string | undefined
  sessionUrl: string | undefined
  environmentId: string | undefined
  sessionId: string | undefined
}>

export type RemoteControlStateTransition =
  | Readonly<{
      mode: 'outbound-only'
      lifecycle: 'ready' | 'connected' | 'reconnecting' | 'failed'
    }>
  | Readonly<{
      mode: 'interactive'
      lifecycle: 'ready'
      connection: RemoteControlReadyConnection
    }>
  | Readonly<{
      mode: 'interactive'
      lifecycle: 'connected' | 'reconnecting'
    }>
  | Readonly<{
      mode: 'interactive'
      lifecycle: 'failed'
      error: string | undefined
    }>

export type RemoteControlFailureState = Readonly<{
  replBridgeEnabled: boolean
  replBridgeError: string | undefined
}>

export type RemoteControlFailureTransition =
  | Readonly<{ type: 'fused'; error: string }>
  | Readonly<{ type: 'unavailable'; fallbackError: string }>
  | Readonly<{ type: 'error'; error: string }>
  | Readonly<{ type: 'dismiss' }>

export type RemoteControlSessionState<PermissionCallbacks> =
  RemoteControlConnectionState &
    Readonly<{
      replBridgePermissionCallbacks?: PermissionCallbacks
    }>

export type RemoteControlSessionTransition<PermissionCallbacks> =
  | Readonly<{
      type: 'activate-outbound'
      sessionId: string
    }>
  | Readonly<{
      type: 'set-permission-callbacks'
      callbacks: PermissionCallbacks
    }>
  | Readonly<{
      type: 'activate-interactive'
      sessionUrl: string
      connectUrl: string | undefined
      environmentId: string
      sessionId: string
    }>
  | Readonly<{ type: 'cleanup' }>

/** Project bridge lifecycle events without owning transport or UI effects. */
export function projectRemoteControlState<
  State extends RemoteControlConnectionState,
>(state: State, transition: RemoteControlStateTransition): State {
  if (transition.mode === 'outbound-only') {
    if (transition.lifecycle === 'failed') {
      return state.replBridgeConnected
        ? { ...state, replBridgeConnected: false }
        : state
    }
    if (
      transition.lifecycle === 'ready' ||
      transition.lifecycle === 'connected'
    ) {
      return state.replBridgeConnected
        ? state
        : { ...state, replBridgeConnected: true }
    }
    return state
  }

  switch (transition.lifecycle) {
    case 'ready': {
      const connection = transition.connection
      if (
        state.replBridgeConnected &&
        !state.replBridgeSessionActive &&
        !state.replBridgeReconnecting &&
        state.replBridgeConnectUrl === connection.connectUrl &&
        state.replBridgeSessionUrl === connection.sessionUrl &&
        state.replBridgeEnvironmentId === connection.environmentId &&
        state.replBridgeSessionId === connection.sessionId
      ) {
        return state
      }
      return {
        ...state,
        replBridgeConnected: true,
        replBridgeSessionActive: false,
        replBridgeReconnecting: false,
        replBridgeConnectUrl: connection.connectUrl,
        replBridgeSessionUrl: connection.sessionUrl,
        replBridgeEnvironmentId: connection.environmentId,
        replBridgeSessionId: connection.sessionId,
        replBridgeError: undefined,
      }
    }
    case 'connected':
      if (state.replBridgeSessionActive) return state
      return {
        ...state,
        replBridgeConnected: true,
        replBridgeSessionActive: true,
        replBridgeReconnecting: false,
        replBridgeError: undefined,
      }
    case 'reconnecting':
      if (state.replBridgeReconnecting) return state
      return {
        ...state,
        replBridgeReconnecting: true,
        replBridgeSessionActive: false,
      }
    case 'failed':
      return {
        ...state,
        replBridgeError: transition.error,
        replBridgeReconnecting: false,
        replBridgeSessionActive: false,
        replBridgeConnected: false,
      }
  }
}

/** Project retry and dismiss outcomes without owning timers or UI effects. */
export function projectRemoteControlFailureState<
  State extends RemoteControlFailureState,
>(state: State, transition: RemoteControlFailureTransition): State {
  switch (transition.type) {
    case 'fused':
      if (
        state.replBridgeError === transition.error &&
        !state.replBridgeEnabled
      ) {
        return state
      }
      return {
        ...state,
        replBridgeError: transition.error,
        replBridgeEnabled: false,
      }
    case 'unavailable':
      return {
        ...state,
        replBridgeError:
          state.replBridgeError ?? transition.fallbackError,
      }
    case 'error':
      return {
        ...state,
        replBridgeError: transition.error,
      }
    case 'dismiss':
      if (!state.replBridgeError) return state
      return {
        ...state,
        replBridgeEnabled: false,
        replBridgeError: undefined,
      }
  }
}

/** Project successful activation and cleanup without owning bridge effects. */
export function projectRemoteControlSessionState<
  PermissionCallbacks,
  State extends RemoteControlSessionState<PermissionCallbacks>,
>(
  state: State,
  transition: RemoteControlSessionTransition<PermissionCallbacks>,
): State {
  switch (transition.type) {
    case 'activate-outbound':
      if (
        state.replBridgeConnected &&
        state.replBridgeSessionId === transition.sessionId
      ) {
        return state
      }
      return {
        ...state,
        replBridgeConnected: true,
        replBridgeSessionId: transition.sessionId,
        replBridgeSessionUrl: undefined,
        replBridgeConnectUrl: undefined,
        replBridgeError: undefined,
      }
    case 'set-permission-callbacks':
      return {
        ...state,
        replBridgePermissionCallbacks: transition.callbacks,
      }
    case 'activate-interactive':
      if (
        state.replBridgeConnected &&
        state.replBridgeSessionUrl === transition.sessionUrl
      ) {
        return state
      }
      return {
        ...state,
        replBridgeConnected: true,
        replBridgeSessionUrl: transition.sessionUrl,
        replBridgeConnectUrl:
          transition.connectUrl ?? state.replBridgeConnectUrl,
        replBridgeEnvironmentId: transition.environmentId,
        replBridgeSessionId: transition.sessionId,
        replBridgeError: undefined,
      }
    case 'cleanup':
      if (
        !state.replBridgeConnected &&
        !state.replBridgeSessionActive &&
        !state.replBridgeError
      ) {
        return state
      }
      return {
        ...state,
        replBridgeConnected: false,
        replBridgeSessionActive: false,
        replBridgeReconnecting: false,
        replBridgeConnectUrl: undefined,
        replBridgeSessionUrl: undefined,
        replBridgeEnvironmentId: undefined,
        replBridgeSessionId: undefined,
        replBridgeError: undefined,
        replBridgePermissionCallbacks: undefined,
      }
  }
}
