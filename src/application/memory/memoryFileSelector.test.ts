import { describe, expect, test } from 'bun:test'
import {
  createMemorySelectorUseCase,
  deriveMemoryDreamStatus,
  hasRunningDreamTask,
  type MemorySelectorDependencies,
} from './memoryFileSelector.js'
import { encodeMemoryFolderSelection } from './memorySelectionAction.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<MemorySelectorDependencies> = {},
): MemorySelectorDependencies {
  return {
    ensureFolder: async path => {
      events.push(['ensure-folder', path])
    },
    openFolder: async path => {
      events.push(['open-folder', path])
    },
    setAutoMemoryEnabled: enabled => {
      events.push(['set-auto-memory', enabled])
    },
    trackAutoMemoryToggle: enabled => {
      events.push(['track-auto-memory', enabled])
    },
    setAutoDreamEnabled: enabled => {
      events.push(['set-auto-dream', enabled])
    },
    trackAutoDreamToggle: enabled => {
      events.push(['track-auto-dream', enabled])
    },
    isAutoMemoryEnabled: () => {
      events.push(['read-auto-memory'])
      return true
    },
    isAutoDreamEnabled: () => {
      events.push(['read-auto-dream'])
      return false
    },
    readLastConsolidatedAt: async () => {
      events.push(['read-last-consolidated-at'])
      return 123
    },
    ...overrides,
  }
}

describe('memory selector application use case', () => {
  test('exposes dream status rules through the application boundary', () => {
    expect(
      hasRunningDreamTask({ dream: { type: 'dream', status: 'running' } }),
    ).toBe(true)
    expect(
      deriveMemoryDreamStatus({
        isRunning: false,
        lastConsolidatedAt: 42,
      }),
    ).toEqual({ kind: 'last-ran', timestamp: 42 })
  })

  test('keeps remembered selection state within the use-case instance', () => {
    const options = [{ value: '/user' }, { value: '/project' }]
    const selector = createMemorySelectorUseCase(createDependencies([]))
    const otherSelector = createMemorySelectorUseCase(createDependencies([]))

    expect(selector.getInitialPath(options)).toBe('/user')
    selector.rememberPath('/project')
    expect(selector.getInitialPath(options)).toBe('/project')
    expect(selector.getInitialPath([{ value: '/user' }])).toBe('/user')
    expect(otherSelector.getInitialPath(options)).toBe('/user')
  })

  test('routes folder actions and remembers file selections in order', async () => {
    const events: unknown[] = []
    let signalOpened = () => {}
    const opened = new Promise<void>(resolve => {
      signalOpened = resolve
    })
    const selector = createMemorySelectorUseCase(
      createDependencies(events, {
        openFolder: async path => {
          events.push(['open-folder', path])
          signalOpened()
        },
      }),
    )

    selector.select(encodeMemoryFolderSelection('/memory'), path => {
      events.push(['select-file', path])
    })
    expect(events).toEqual([['ensure-folder', '/memory']])
    await opened
    expect(events).toEqual([
      ['ensure-folder', '/memory'],
      ['open-folder', '/memory'],
    ])

    selector.select('/project', path => {
      events.push(['select-file', path])
      expect(selector.getInitialPath([{ value: '/project' }])).toBe('/project')
    })
    expect(events.at(-1)).toEqual(['select-file', '/project'])
  })

  test('opens a folder asynchronously after ensuring it exists', async () => {
    const events: unknown[] = []
    let signalOpened = () => {}
    const opened = new Promise<void>(resolve => {
      signalOpened = resolve
    })
    const selector = createMemorySelectorUseCase(
      createDependencies(events, {
        openFolder: async path => {
          events.push(['open-folder', path])
          signalOpened()
        },
      }),
    )

    expect(selector.openFolder('/memory')).toBeUndefined()
    expect(events).toEqual([['ensure-folder', '/memory']])
    await opened
    expect(events).toEqual([
      ['ensure-folder', '/memory'],
      ['open-folder', '/memory'],
    ])
  })

  test('still opens the folder when directory creation fails', async () => {
    const events: unknown[] = []
    let signalOpened = () => {}
    const opened = new Promise<void>(resolve => {
      signalOpened = resolve
    })
    const selector = createMemorySelectorUseCase(
      createDependencies(events, {
        ensureFolder: async path => {
          events.push(['ensure-folder', path])
          throw new Error('unavailable')
        },
        openFolder: async path => {
          events.push(['open-folder', path])
          signalOpened()
        },
      }),
    )

    selector.openFolder('/memory')
    await opened
    expect(events).toEqual([
      ['ensure-folder', '/memory'],
      ['open-folder', '/memory'],
    ])
  })

  test('preserves settings, UI state, and telemetry ordering', () => {
    const events: unknown[] = []
    const selector = createMemorySelectorUseCase(
      createDependencies(events),
    )

    selector.toggleAutoMemory(true, () => {
      events.push(['update-auto-memory-state', true])
    })
    selector.toggleAutoDream(false, () => {
      events.push(['update-auto-dream-state', false])
    })

    expect(events).toEqual([
      ['set-auto-memory', true],
      ['update-auto-memory-state', true],
      ['track-auto-memory', true],
      ['set-auto-dream', false],
      ['update-auto-dream-state', false],
      ['track-auto-dream', false],
    ])
  })

  test('does not track a toggle when its state update throws', () => {
    const events: unknown[] = []
    const failure = new Error('state update failed')
    const selector = createMemorySelectorUseCase(
      createDependencies(events),
    )

    expect(() =>
      selector.toggleAutoMemory(true, () => {
        events.push(['update-auto-memory-state', true])
        throw failure
      }),
    ).toThrow(failure)
    expect(events).toEqual([
      ['set-auto-memory', true],
      ['update-auto-memory-state', true],
    ])
  })

  test('reads initial toggle settings through the injected ports', () => {
    const events: unknown[] = []
    const selector = createMemorySelectorUseCase(
      createDependencies(events),
    )

    expect(selector.isAutoMemoryEnabled()).toBe(true)
    expect(selector.isAutoDreamEnabled()).toBe(false)
    expect(selector.isAutoMemoryEnabled()).toBe(true)
    expect(events).toEqual([
      ['read-auto-memory'],
      ['read-auto-dream'],
      ['read-auto-memory'],
    ])
  })

  test('returns the persisted dream timestamp', async () => {
    const events: unknown[] = []
    const selector = createMemorySelectorUseCase(
      createDependencies(events),
    )

    await expect(selector.readLastConsolidatedAt()).resolves.toBe(123)
    expect(events).toEqual([['read-last-consolidated-at']])
  })
})
