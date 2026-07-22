import { describe, expect, test } from 'bun:test'
import { createCollectRemoteSessions } from './collectRemoteSessions.js'

describe('collect remote insights sessions', () => {
  test('preserves host order while aggregating concurrent copy results', async () => {
    const events: string[] = []
    const collect = createCollectRemoteSessions({
      listRunningHosts: async () => ['beta', 'alpha', 'empty'],
      countSessions: async host => {
        events.push(`count:${host}`)
        return host === 'beta' ? 4 : host === 'alpha' ? 2 : 0
      },
      copySessions: async (host, destination) => {
        events.push(`copy:${host}:${destination}`)
        return host === 'beta'
          ? { copied: 3, skipped: 1 }
          : { copied: 1, skipped: 1 }
      },
    })

    expect(await collect('/local/projects')).toEqual({
      hosts: [
        { name: 'beta', sessionCount: 4 },
        { name: 'alpha', sessionCount: 2 },
        { name: 'empty', sessionCount: 0 },
      ],
      totalCopied: 4,
      totalSkipped: 2,
    })
    expect(events).toContain('copy:beta:/local/projects')
    expect(events).toContain('copy:alpha:/local/projects')
    expect(events).not.toContain('copy:empty:/local/projects')
  })

  test('returns empty totals when discovery has no running hosts', async () => {
    const collect = createCollectRemoteSessions({
      listRunningHosts: async () => [],
      countSessions: async () => {
        throw new Error('must not count')
      },
      copySessions: async () => {
        throw new Error('must not copy')
      },
    })

    expect(await collect('/local/projects')).toEqual({
      hosts: [],
      totalCopied: 0,
      totalSkipped: 0,
    })
  })
})
