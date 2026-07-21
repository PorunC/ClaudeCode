import { describe, expect, test } from 'bun:test'
import {
  createCleanupStaleIdeLockfilesUseCase,
  type CleanupStaleIdeLockfilesDependencies,
  type IdeLockfileLivenessInfo,
} from './cleanupStaleLockfiles.js'

function createDependencies(
  events: unknown[],
  records: Record<string, IdeLockfileLivenessInfo | null>,
  overrides: Partial<CleanupStaleIdeLockfilesDependencies> = {},
): CleanupStaleIdeLockfilesDependencies {
  return {
    listLockfiles: async () => Object.keys(records),
    readLockfile: async path => {
      events.push(['read', path])
      return records[path] ?? null
    },
    resolveHost: async (runningInWindows, port) => {
      events.push(['host', runningInWindows, port])
      return '127.0.0.1'
    },
    isProcessRunning: pid => {
      events.push(['process', pid])
      return true
    },
    isWsl: () => {
      events.push('wsl?')
      return false
    },
    isConnectionResponding: async (host, port) => {
      events.push(['connection', host, port])
      return true
    },
    removeLockfile: async path => {
      events.push(['remove', path])
    },
    reportError: error => events.push(['error', error]),
    ...overrides,
  }
}

describe('stale IDE lockfile cleanup application flow', () => {
  test('deletes unreadable lockfiles without resolving a host', async () => {
    const events: unknown[] = []
    const cleanup = createCleanupStaleIdeLockfilesUseCase(
      createDependencies(events, { unreadable: null }),
    )

    await cleanup()

    expect(events).toEqual([
      ['read', 'unreadable'],
      ['remove', 'unreadable'],
    ])
  })

  test('resolves the host but keeps a lockfile for a running process', async () => {
    const events: unknown[] = []
    const cleanup = createCleanupStaleIdeLockfilesUseCase(
      createDependencies(events, {
        active: { pid: 12, port: 3000, runningInWindows: false },
      }),
    )

    await cleanup()

    expect(events).toEqual([
      ['read', 'active'],
      ['host', false, 3000],
      ['process', 12],
    ])
  })

  test('deletes a dead non-WSL process without probing its connection', async () => {
    const events: unknown[] = []
    const cleanup = createCleanupStaleIdeLockfilesUseCase(
      createDependencies(
        events,
        { stale: { pid: 12, port: 3000, runningInWindows: false } },
        { isProcessRunning: () => false },
      ),
    )

    await cleanup()

    expect(events).toEqual([
      ['read', 'stale'],
      ['host', false, 3000],
      'wsl?',
      ['remove', 'stale'],
    ])
  })

  test('uses connection liveness to disambiguate dead WSL PIDs', async () => {
    const events: unknown[] = []
    const responses = [true, false]
    const cleanup = createCleanupStaleIdeLockfilesUseCase(
      createDependencies(
        events,
        {
          responding: { pid: 1, port: 3001, runningInWindows: true },
          stale: { pid: 2, port: 3002, runningInWindows: true },
        },
        {
          isProcessRunning: () => false,
          isWsl: () => true,
          isConnectionResponding: async (host, port) => {
            events.push(['connection', host, port])
            return responses.shift()!
          },
        },
      ),
    )

    await cleanup()

    expect(events).toEqual([
      ['read', 'responding'],
      ['host', true, 3001],
      ['connection', '127.0.0.1', 3001],
      ['read', 'stale'],
      ['host', true, 3002],
      ['connection', '127.0.0.1', 3002],
      ['remove', 'stale'],
    ])
  })

  test('checks connection liveness when a lockfile has no PID', async () => {
    const events: unknown[] = []
    const cleanup = createCleanupStaleIdeLockfilesUseCase(
      createDependencies(
        events,
        { stale: { port: 4000, runningInWindows: false } },
        { isConnectionResponding: async () => false },
      ),
    )

    await cleanup()

    expect(events).toEqual([
      ['read', 'stale'],
      ['host', false, 4000],
      ['remove', 'stale'],
    ])
  })

  test('reports delete failures and continues with later lockfiles', async () => {
    const events: unknown[] = []
    const error = new Error('unlink failed')
    const cleanup = createCleanupStaleIdeLockfilesUseCase(
      createDependencies(
        events,
        { first: null, second: null },
        {
          removeLockfile: async path => {
            events.push(['remove', path])
            if (path === 'first') throw error
          },
        },
      ),
    )

    await cleanup()

    expect(events).toEqual([
      ['read', 'first'],
      ['remove', 'first'],
      ['error', error],
      ['read', 'second'],
      ['remove', 'second'],
    ])
  })

  test('reports top-level dependency failures and stops the pass', async () => {
    const error = new Error('listing failed')
    const events: unknown[] = []
    const cleanup = createCleanupStaleIdeLockfilesUseCase(
      createDependencies(events, {}, {
        listLockfiles: async () => {
          throw error
        },
      }),
    )

    await cleanup()

    expect(events).toEqual([['error', error]])
  })
})
