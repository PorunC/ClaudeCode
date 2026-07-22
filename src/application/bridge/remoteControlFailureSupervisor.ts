export type RemoteControlInitializationDecision =
  | Readonly<{ type: 'attempt' }>
  | Readonly<{ type: 'fused'; consecutiveFailures: number }>

export type RemoteControlFailureSupervisorDependencies<TimerHandle> =
  Readonly<{
    maxConsecutiveFailures: number
    scheduleDismiss(callback: () => void): TimerHandle
    cancelDismiss(handle: TimerHandle): void
  }>

export type RemoteControlFailureSupervisor = Readonly<{
  getInitializationDecision(): RemoteControlInitializationDecision
  recordFailure(): number
  recordSuccess(): void
  clearDismiss(): void
  scheduleDismiss(callback: () => void): void
}>

/** Supervise remote-control initialization retries and one dismiss timer. */
export function createRemoteControlFailureSupervisor<TimerHandle>(
  dependencies: RemoteControlFailureSupervisorDependencies<TimerHandle>,
): RemoteControlFailureSupervisor {
  let consecutiveFailures = 0
  let dismissTimer: { handle: TimerHandle } | null = null

  function clearDismiss(): void {
    if (!dismissTimer) return
    dependencies.cancelDismiss(dismissTimer.handle)
    dismissTimer = null
  }

  function scheduleDismiss(callback: () => void): void {
    clearDismiss()
    let firedSynchronously = false
    const handle = dependencies.scheduleDismiss(() => {
      firedSynchronously = true
      dismissTimer = null
      callback()
    })
    if (!firedSynchronously) {
      dismissTimer = { handle }
    }
  }

  return {
    getInitializationDecision() {
      return consecutiveFailures >= dependencies.maxConsecutiveFailures
        ? { type: 'fused', consecutiveFailures }
        : { type: 'attempt' }
    },
    recordFailure() {
      consecutiveFailures += 1
      return consecutiveFailures
    },
    recordSuccess() {
      consecutiveFailures = 0
    },
    clearDismiss,
    scheduleDismiss,
  }
}
