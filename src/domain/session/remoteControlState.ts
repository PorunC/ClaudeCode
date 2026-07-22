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
