import { spawn } from 'child_process'
import type {
  PreventSleepCallbacks,
  PreventSleepRuntime,
} from '../../application/power/preventSleep.js'

// Caffeinate exits after this timeout, so an orphaned process self-cleans.
const CAFFEINATE_TIMEOUT_SECONDS = 300
const RESTART_INTERVAL_MS = 4 * 60 * 1000

export type CaffeinateProcess = {
  unref(): void
  on(event: 'error', listener: (error: Error) => void): unknown
  on(event: 'exit', listener: () => void): unknown
  kill(signal: 'SIGKILL'): unknown
}

export type CaffeinateTimer = {
  unref(): void
}

export type CaffeinateSystem = {
  isMacOS(): boolean
  spawn(
    command: string,
    args: string[],
    options: { stdio: 'ignore' },
  ): CaffeinateProcess
  setInterval(callback: () => void, delayMs: number): CaffeinateTimer
  clearInterval(timer: CaffeinateTimer): void
}

export type CaffeinateLifecycle = {
  registerCleanup(cleanup: () => Promise<void>): void
  log(message: string): void
}

const defaultSystem: CaffeinateSystem = {
  isMacOS: () => process.platform === 'darwin',
  spawn: (command, args, options) =>
    spawn(command, args, options) as unknown as CaffeinateProcess,
  setInterval: (callback, delayMs) =>
    setInterval(callback, delayMs) as unknown as CaffeinateTimer,
  clearInterval: timer =>
    clearInterval(timer as unknown as ReturnType<typeof setInterval>),
}

/** Manage the macOS process and timer used by the application controller. */
export function createCaffeinateSleepInhibitor(
  lifecycle: CaffeinateLifecycle,
  system: CaffeinateSystem = defaultSystem,
): PreventSleepRuntime {
  let caffeinateProcess: CaffeinateProcess | null = null
  let restartInterval: CaffeinateTimer | null = null
  let cleanupRegistered = false

  function stopRestartInterval(): void {
    if (restartInterval !== null) {
      system.clearInterval(restartInterval)
      restartInterval = null
    }
  }

  function killCaffeinate(): void {
    if (caffeinateProcess !== null) {
      const processToKill = caffeinateProcess
      caffeinateProcess = null
      try {
        // SIGKILL preserves the immediate termination behavior of the facade.
        processToKill.kill('SIGKILL')
        lifecycle.log('Stopped caffeinate, allowing sleep')
      } catch {
        // The process may have already exited.
      }
    }
  }

  function spawnCaffeinate(callbacks: PreventSleepCallbacks): void {
    if (!system.isMacOS()) return
    if (caffeinateProcess !== null) return

    if (!cleanupRegistered) {
      cleanupRegistered = true
      lifecycle.registerCleanup(async () => {
        callbacks.forceStop()
      })
    }

    try {
      caffeinateProcess = system.spawn(
        'caffeinate',
        ['-i', '-t', String(CAFFEINATE_TIMEOUT_SECONDS)],
        { stdio: 'ignore' },
      )
      caffeinateProcess.unref()

      const thisProcess = caffeinateProcess
      caffeinateProcess.on('error', error => {
        lifecycle.log(`caffeinate spawn error: ${error.message}`)
        if (caffeinateProcess === thisProcess) caffeinateProcess = null
      })

      caffeinateProcess.on('exit', () => {
        if (caffeinateProcess === thisProcess) caffeinateProcess = null
      })

      lifecycle.log('Started caffeinate to prevent sleep')
    } catch {
      // Silently fail when caffeinate is unavailable or spawn fails.
      caffeinateProcess = null
    }
  }

  function startRestartInterval(callbacks: PreventSleepCallbacks): void {
    if (!system.isMacOS()) return
    if (restartInterval !== null) return

    restartInterval = system.setInterval(() => {
      if (callbacks.isActive()) {
        lifecycle.log('Restarting caffeinate to maintain sleep prevention')
        killCaffeinate()
        spawnCaffeinate(callbacks)
      }
    }, RESTART_INTERVAL_MS)

    restartInterval.unref()
  }

  return {
    start(callbacks): void {
      spawnCaffeinate(callbacks)
      startRestartInterval(callbacks)
    },
    stop(): void {
      stopRestartInterval()
      killCaffeinate()
    },
  }
}
