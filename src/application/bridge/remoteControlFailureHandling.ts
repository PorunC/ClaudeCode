import {
  projectRemoteControlFailureState,
  type RemoteControlFailureState,
} from '../../domain/session/remoteControlState.js'
import type { RemoteControlFailureSupervisor } from './remoteControlFailureSupervisor.js'

export const REMOTE_CONTROL_FAILURE_DISMISS_MS = 10_000
export const REMOTE_CONTROL_MAX_CONSECUTIVE_FAILURES = 3

export type RemoteControlFailureRequest<State> = Readonly<{
  supervisor: RemoteControlFailureSupervisor | null
  isCancelled(): boolean
  updateState(updater: (state: State) => State): void
}>

export type RemoteControlFusedFailureRequest<State> = Readonly<{
  supervisor: RemoteControlFailureSupervisor | null
  updateState(updater: (state: State) => State): void
  notifyFailure(detail: string): void
}>

export type RemoteControlThrownFailureRequest<State, Message> =
  RemoteControlFailureRequest<State> &
    Readonly<{
      error: unknown
      outboundOnly: boolean
      notifyFailure(detail: string): void
      updateMessages(updater: (messages: Message[]) => Message[]): void
    }>

export type RemoteControlFailureRuntime<State, Message> = Readonly<{
  createSupervisor(): RemoteControlFailureSupervisor
  shouldStopForFuse(request: RemoteControlFusedFailureRequest<State>): boolean
  handleUnavailable(request: RemoteControlFailureRequest<State>): void
  handleThrown(
    request: RemoteControlThrownFailureRequest<State, Message>,
  ): void
  scheduleDismiss(request: RemoteControlFailureRequest<State>): void
  clearDismiss(supervisor: RemoteControlFailureSupervisor | null): void
  recordSuccess(supervisor: RemoteControlFailureSupervisor | null): void
}>

export type RemoteControlFailureRuntimeDependencies<Message> = Readonly<{
  createSupervisor(): RemoteControlFailureSupervisor
  fuseHint: string
  unavailableHint: string
  formatError(error: unknown): string
  createWarningMessage(errorMessage: string): Message
  onFused(consecutiveFailures: number): void
  onUnavailable(consecutiveFailures: number): void
  onThrown(errorMessage: string, consecutiveFailures: number): void
}>

/** Coordinate bridge retry, failure projection, and delayed dismissal. */
export function createRemoteControlFailureRuntime<
  State extends RemoteControlFailureState,
  Message,
>(
  dependencies: RemoteControlFailureRuntimeDependencies<Message>,
): RemoteControlFailureRuntime<State, Message> {
  function scheduleDismiss(request: RemoteControlFailureRequest<State>): void {
    request.supervisor?.scheduleDismiss(() => {
      if (request.isCancelled()) return
      request.updateState(state =>
        projectRemoteControlFailureState(state, { type: 'dismiss' }),
      )
    })
  }

  return {
    createSupervisor: dependencies.createSupervisor,
    shouldStopForFuse(request) {
      const decision = request.supervisor?.getInitializationDecision()
      if (decision?.type !== 'fused') return false

      dependencies.onFused(decision.consecutiveFailures)
      request.notifyFailure(dependencies.fuseHint)
      request.updateState(state =>
        projectRemoteControlFailureState(state, {
          type: 'fused',
          error: dependencies.fuseHint,
        }),
      )
      return true
    },
    handleUnavailable(request) {
      const consecutiveFailures = request.supervisor?.recordFailure() ?? 0
      dependencies.onUnavailable(consecutiveFailures)
      request.supervisor?.clearDismiss()
      request.updateState(state =>
        projectRemoteControlFailureState(state, {
          type: 'unavailable',
          fallbackError: dependencies.unavailableHint,
        }),
      )
      scheduleDismiss(request)
    },
    handleThrown(request) {
      if (request.isCancelled()) return

      const consecutiveFailures = request.supervisor?.recordFailure() ?? 0
      const message = dependencies.formatError(request.error)
      dependencies.onThrown(message, consecutiveFailures)
      request.supervisor?.clearDismiss()
      request.notifyFailure(message)
      request.updateState(state =>
        projectRemoteControlFailureState(state, {
          type: 'error',
          error: message,
        }),
      )
      scheduleDismiss(request)
      if (!request.outboundOnly) {
        request.updateMessages(messages => [
          ...messages,
          dependencies.createWarningMessage(message),
        ])
      }
    },
    scheduleDismiss,
    clearDismiss(supervisor) {
      supervisor?.clearDismiss()
    },
    recordSuccess(supervisor) {
      supervisor?.recordSuccess()
    },
  }
}
