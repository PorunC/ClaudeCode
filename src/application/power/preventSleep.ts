export type PreventSleepCallbacks = {
  isActive(): boolean
  forceStop(): void
}

export type PreventSleepRuntime = {
  start(callbacks: PreventSleepCallbacks): void
  stop(): void
}

export type PreventSleepController = {
  start(): void
  stop(): void
  forceStop(): void
}

/** Own the reference-counted sleep-prevention workflow without platform I/O. */
export function createPreventSleepController(
  runtime: PreventSleepRuntime,
): PreventSleepController {
  let refCount = 0

  function forceStop(): void {
    refCount = 0
    runtime.stop()
  }

  return {
    start(): void {
      refCount++

      if (refCount === 1) {
        runtime.start({
          isActive: () => refCount > 0,
          forceStop,
        })
      }
    },

    stop(): void {
      if (refCount > 0) {
        refCount--
      }

      if (refCount === 0) {
        runtime.stop()
      }
    },

    forceStop,
  }
}
