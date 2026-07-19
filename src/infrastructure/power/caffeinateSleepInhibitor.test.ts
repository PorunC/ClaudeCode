import { describe, expect, test } from 'bun:test'
import {
  createCaffeinateSleepInhibitor,
  type CaffeinateLifecycle,
  type CaffeinateProcess,
  type CaffeinateSystem,
  type CaffeinateTimer,
} from './caffeinateSleepInhibitor.js'

type FakeProcess = CaffeinateProcess & {
  error(error: Error): void
  exit(): void
  killedWith: string[]
  unrefCount: number
}

type FakeTimer = CaffeinateTimer & {
  callback(): void
  cleared: boolean
  delayMs: number
  unrefCount: number
}

function createRuntime(options?: { macOS?: boolean; spawnFails?: boolean }): {
  system: CaffeinateSystem
  lifecycle: CaffeinateLifecycle
  processes: FakeProcess[]
  spawnCalls: Array<{
    command: string
    args: string[]
    options: { stdio: 'ignore' }
  }>
  timers: FakeTimer[]
  cleanups: Array<() => Promise<void>>
  logs: string[]
} {
  const processes: FakeProcess[] = []
  const spawnCalls: Array<{
    command: string
    args: string[]
    options: { stdio: 'ignore' }
  }> = []
  const timers: FakeTimer[] = []
  const cleanups: Array<() => Promise<void>> = []
  const logs: string[] = []
  const lifecycle: CaffeinateLifecycle = {
    registerCleanup: cleanup => cleanups.push(cleanup),
    log: message => logs.push(message),
  }
  const system: CaffeinateSystem = {
    isMacOS: () => options?.macOS ?? true,
    spawn: (command, args, spawnOptions) => {
      spawnCalls.push({ command, args, options: spawnOptions })
      if (options?.spawnFails) throw new Error('caffeinate unavailable')
      const listeners = {
        error: (_error: Error) => {},
        exit: () => {},
      }
      const process: FakeProcess = {
        killedWith: [],
        unrefCount: 0,
        unref() {
          this.unrefCount++
        },
        on(event, listener) {
          if (event === 'error') listeners.error = listener
          else listeners.exit = listener
          return this
        },
        kill(signal) {
          this.killedWith.push(signal)
          return true
        },
        error(error) {
          listeners.error(error)
        },
        exit() {
          listeners.exit()
        },
      }
      processes.push(process)
      return process
    },
    setInterval: (callback, delayMs) => {
      const timer: FakeTimer = {
        callback,
        delayMs,
        cleared: false,
        unrefCount: 0,
        unref() {
          this.unrefCount++
        },
      }
      timers.push(timer)
      return timer
    },
    clearInterval: timer => {
      const fakeTimer = timer as FakeTimer
      fakeTimer.cleared = true
    },
  }
  return {
    system,
    lifecycle,
    processes,
    spawnCalls,
    timers,
    cleanups,
    logs,
  }
}

function activeCallbacks(active = true) {
  return {
    isActive: () => active,
    forceStop: () => {},
  }
}

describe('caffeinate infrastructure adapter', () => {
  test('is a no-op outside macOS', () => {
    const state = createRuntime({ macOS: false })
    const inhibitor = createCaffeinateSleepInhibitor(
      state.lifecycle,
      state.system,
    )

    inhibitor.start(activeCallbacks())
    inhibitor.stop()

    expect(state.processes).toEqual([])
    expect(state.timers).toEqual([])
    expect(state.cleanups).toEqual([])
  })

  test('starts the configured process and one unrefed restart timer', () => {
    const state = createRuntime()
    const inhibitor = createCaffeinateSleepInhibitor(
      state.lifecycle,
      state.system,
    )

    inhibitor.start(activeCallbacks())
    inhibitor.start(activeCallbacks())

    expect(state.spawnCalls).toEqual([
      {
        command: 'caffeinate',
        args: ['-i', '-t', '300'],
        options: { stdio: 'ignore' },
      },
    ])
    expect(state.processes).toHaveLength(1)
    expect(state.processes[0]!.unrefCount).toBe(1)
    expect(state.timers).toHaveLength(1)
    expect(state.timers[0]!.delayMs).toBe(240_000)
    expect(state.timers[0]!.unrefCount).toBe(1)
    expect(state.cleanups).toHaveLength(1)
    expect(state.logs).toEqual(['Started caffeinate to prevent sleep'])
  })

  test('restarts only while active and ignores stale process events', () => {
    const state = createRuntime()
    const inhibitor = createCaffeinateSleepInhibitor(
      state.lifecycle,
      state.system,
    )
    let active = false
    const callbacks = {
      isActive: () => active,
      forceStop: () => {},
    }
    inhibitor.start(callbacks)
    const first = state.processes[0]!

    state.timers[0]!.callback()
    expect(state.processes).toHaveLength(1)

    active = true
    state.timers[0]!.callback()
    const second = state.processes[1]!
    expect(first.killedWith).toEqual(['SIGKILL'])
    expect(state.logs).toEqual([
      'Started caffeinate to prevent sleep',
      'Restarting caffeinate to maintain sleep prevention',
      'Stopped caffeinate, allowing sleep',
      'Started caffeinate to prevent sleep',
    ])

    first.exit()
    second.error(new Error('spawn failed'))
    expect(state.logs.at(-1)).toBe('caffeinate spawn error: spawn failed')

    state.timers[0]!.callback()
    expect(state.processes).toHaveLength(3)
  })

  test('stops the timer before killing the active process', () => {
    const state = createRuntime()
    const inhibitor = createCaffeinateSleepInhibitor(
      state.lifecycle,
      state.system,
    )
    inhibitor.start(activeCallbacks())
    const process = state.processes[0]!

    inhibitor.stop()

    expect(state.timers[0]!.cleared).toBe(true)
    expect(process.killedWith).toEqual(['SIGKILL'])
    expect(state.logs.at(-1)).toBe('Stopped caffeinate, allowing sleep')
  })

  test('registers cleanup before a spawn failure and continues to retry', () => {
    const state = createRuntime({ spawnFails: true })
    const inhibitor = createCaffeinateSleepInhibitor(
      state.lifecycle,
      state.system,
    )

    inhibitor.start(activeCallbacks())
    expect(state.cleanups).toHaveLength(1)
    expect(state.logs).toEqual([])
    expect(state.timers).toHaveLength(1)

    state.timers[0]!.callback()
    expect(state.logs).toEqual([
      'Restarting caffeinate to maintain sleep prevention',
    ])
  })
})
