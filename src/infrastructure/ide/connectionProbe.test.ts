import { describe, expect, test } from 'bun:test'
import {
  createIdeConnectionHostResolver,
  createIdeConnectionProbe,
  type IdeConnectionHostDependencies,
} from './connectionProbe.js'

function createHostDependencies(
  overrides: Partial<IdeConnectionHostDependencies> = {},
): IdeConnectionHostDependencies {
  return {
    getHostOverride: () => undefined,
    getPlatform: () => 'linux',
    readDefaultRoute: async () => null,
    checkConnection: async () => false,
    ...overrides,
  }
}

describe('IDE connection probe', () => {
  test('resolves true on connect and destroys the socket', async () => {
    const listeners: Record<string, () => void> = {}
    let destroyed = false
    let options: unknown
    const probe = createIdeConnectionProbe(input => {
      options = input
      return {
        on: (event, listener) => {
          listeners[event] = listener
        },
        destroy: () => {
          destroyed = true
        },
      }
    })

    const result = probe('host', 1234, 250)
    listeners.connect!()

    expect(await result).toBe(true)
    expect(options).toEqual({ host: 'host', port: 1234, timeout: 250 })
    expect(destroyed).toBe(true)
  })

  test('preserves error and timeout socket behavior', async () => {
    for (const event of ['error', 'timeout'] as const) {
      const listeners: Record<string, () => void> = {}
      let destroyed = false
      const probe = createIdeConnectionProbe(() => ({
        on: (name, listener) => {
          listeners[name] = listener
        },
        destroy: () => {
          destroyed = true
        },
      }))

      const result = probe('host', 1234)
      listeners[event]!()

      expect(await result).toBe(false)
      expect(destroyed).toBe(event === 'timeout')
    }
  })

  test('preserves socket construction rejections', async () => {
    const probe = createIdeConnectionProbe(() => {
      throw new Error('invalid connection')
    })

    await expect(probe('host', 1234)).rejects.toThrow('invalid connection')
  })
})

describe('IDE connection host resolution', () => {
  test('prefers the explicit host override', async () => {
    const resolver = createIdeConnectionHostResolver(
      createHostDependencies({
        getHostOverride: () => '10.0.0.5',
        getPlatform: () => {
          throw new Error('platform should be skipped')
        },
      }),
    )

    expect(await resolver(true, 1234)).toBe('10.0.0.5')
  })

  test('uses loopback outside cross-OS WSL connections', async () => {
    const readRoute = () => {
      throw new Error('route should be skipped')
    }
    const outsideWsl = createIdeConnectionHostResolver(
      createHostDependencies({ readDefaultRoute: readRoute }),
    )
    const nativeWsl = createIdeConnectionHostResolver(
      createHostDependencies({
        getPlatform: () => 'wsl',
        readDefaultRoute: readRoute,
      }),
    )

    expect(await outsideWsl(true, 1234)).toBe('127.0.0.1')
    expect(await nativeWsl(false, 1234)).toBe('127.0.0.1')
  })

  test('uses a responding WSL gateway and caches by runtime and port', async () => {
    let routeReads = 0
    const checked: unknown[] = []
    const resolver = createIdeConnectionHostResolver(
      createHostDependencies({
        getPlatform: () => 'wsl',
        readDefaultRoute: async () => {
          routeReads++
          return 'default via 172.20.0.1 dev eth0'
        },
        checkConnection: async (host, port) => {
          checked.push([host, port])
          return true
        },
      }),
    )

    expect(await resolver(true, 4321)).toBe('172.20.0.1')
    expect(await resolver(true, 4321)).toBe('172.20.0.1')
    expect(routeReads).toBe(1)
    expect(checked).toEqual([['172.20.0.1', 4321]])
  })

  test('falls back to loopback for missing, unreachable, or failed routes', async () => {
    const routes = [
      async () => null,
      async () => 'default via 172.20.0.1 dev eth0',
      async () => {
        throw new Error('route failed')
      },
    ]

    for (const readDefaultRoute of routes) {
      const resolver = createIdeConnectionHostResolver(
        createHostDependencies({
          getPlatform: () => 'wsl',
          readDefaultRoute,
          checkConnection: async () => false,
        }),
      )
      expect(await resolver(true, 4321)).toBe('127.0.0.1')
    }
  })
})
