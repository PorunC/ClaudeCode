import { describe, expect, test } from 'bun:test'
import {
  createPreventSleepController,
  type PreventSleepCallbacks,
  type PreventSleepRuntime,
} from './preventSleep.js'

function createRuntime(): {
  runtime: PreventSleepRuntime
  starts: PreventSleepCallbacks[]
  stops: number
} {
  const starts: PreventSleepCallbacks[] = []
  const state = { stops: 0 }
  const runtime: PreventSleepRuntime = {
    start: callbacks => starts.push(callbacks),
    stop: () => state.stops++,
  }
  return {
    runtime,
    starts,
    get stops() {
      return state.stops
    },
  }
}

describe('prevent-sleep application controller', () => {
  test('starts the runtime only for the first reference and stops at zero', () => {
    const state = createRuntime()
    const controller = createPreventSleepController(state.runtime)

    controller.start()
    controller.start()
    expect(state.starts).toHaveLength(1)
    expect(state.starts[0]!.isActive()).toBe(true)

    controller.stop()
    expect(state.stops).toBe(0)
    expect(state.starts[0]!.isActive()).toBe(true)

    controller.stop()
    expect(state.stops).toBe(1)
    expect(state.starts[0]!.isActive()).toBe(false)

    // The historical facade calls the runtime cleanup again for repeated stops.
    controller.stop()
    expect(state.stops).toBe(2)
  })

  test('force stop resets references and allows a later start', () => {
    const state = createRuntime()
    const controller = createPreventSleepController(state.runtime)

    controller.start()
    controller.start()
    state.starts[0]!.forceStop()
    expect(state.stops).toBe(1)
    expect(state.starts[0]!.isActive()).toBe(false)

    controller.start()
    expect(state.starts).toHaveLength(2)
    expect(state.starts[1]!.isActive()).toBe(true)

    controller.forceStop()
    expect(state.stops).toBe(2)
  })
})
