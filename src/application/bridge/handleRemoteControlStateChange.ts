import {
  projectRemoteControlState,
  type RemoteControlConnectionState,
} from '../../domain/session/remoteControlState.js'

export type RemoteControlLifecycleState =
  | 'ready'
  | 'connected'
  | 'reconnecting'
  | 'failed'

export type RemoteControlStateChangeTarget = Readonly<{
  bridgeSessionId: string
  environmentId: string
  sessionIngressUrl: string
}>

export type RemoteControlStateChangeRequest<State, Target> = Readonly<{
  mode: 'outbound-only' | 'interactive'
  lifecycle: RemoteControlLifecycleState
  detail: string | undefined
  isCancelled(): boolean
  getTarget(): Target | null
  updateState(updater: (state: State) => State): void
  onOutboundState(
    lifecycle: RemoteControlLifecycleState,
    detail: string | undefined,
  ): void
  publishConnected(): void
  clearFailureDismiss(): void
  notifyFailure(detail: string | undefined): void
  scheduleFailureDismiss(): void
}>

export type RemoteControlStateChangeHandler<State, Target> = (
  request: RemoteControlStateChangeRequest<State, Target>,
) => void

export type RemoteControlStateChangeDependencies<
  Target extends RemoteControlStateChangeTarget,
> = Readonly<{
  buildConnectUrl(target: Target): string
  buildSessionUrl(target: Target): string
}>

/** Coordinate one bridge lifecycle event over explicit state and effect ports. */
export function createRemoteControlStateChangeHandler<
  State extends RemoteControlConnectionState,
  Target extends RemoteControlStateChangeTarget,
>(
  dependencies: RemoteControlStateChangeDependencies<Target>,
): RemoteControlStateChangeHandler<State, Target> {
  return request => {
    if (request.isCancelled()) return

    if (request.mode === 'outbound-only') {
      request.onOutboundState(request.lifecycle, request.detail)
      if (request.lifecycle !== 'reconnecting') {
        request.updateState(state =>
          projectRemoteControlState(state, {
            mode: 'outbound-only',
            lifecycle: request.lifecycle,
          }),
        )
      }
      return
    }

    switch (request.lifecycle) {
      case 'ready': {
        const target = request.getTarget()
        request.updateState(state =>
          projectRemoteControlState(state, {
            mode: 'interactive',
            lifecycle: 'ready',
            connection: {
              connectUrl:
                target && target.environmentId !== ''
                  ? dependencies.buildConnectUrl(target)
                  : state.replBridgeConnectUrl,
              sessionUrl: target
                ? dependencies.buildSessionUrl(target)
                : state.replBridgeSessionUrl,
              environmentId: target?.environmentId,
              sessionId: target?.bridgeSessionId,
            },
          }),
        )
        return
      }
      case 'connected':
        request.updateState(state =>
          projectRemoteControlState(state, {
            mode: 'interactive',
            lifecycle: 'connected',
          }),
        )
        request.publishConnected()
        return
      case 'reconnecting':
        request.updateState(state =>
          projectRemoteControlState(state, {
            mode: 'interactive',
            lifecycle: 'reconnecting',
          }),
        )
        return
      case 'failed':
        request.clearFailureDismiss()
        request.notifyFailure(request.detail)
        request.updateState(state =>
          projectRemoteControlState(state, {
            mode: 'interactive',
            lifecycle: 'failed',
            error: request.detail,
          }),
        )
        request.scheduleFailureDismiss()
    }
  }
}
