import { describe, expect, test } from 'bun:test'
import {
  createGetReleaseNotesUseCase,
  type ReleaseNotes,
} from './getReleaseNotes.js'

const FRESH_NOTES: ReleaseNotes = [['2.0.0', ['fresh']]]
const CACHED_NOTES: ReleaseNotes = [['1.0.0', ['cached']]]

function pending(): Promise<void> {
  return new Promise(() => {})
}

describe('get release notes application flow', () => {
  test('creates the timeout before refresh and returns fresh notes', async () => {
    const events: unknown[] = []
    const getReleaseNotes = createGetReleaseNotesUseCase({
      createTimeout: delayMs => {
        events.push(['timeout', delayMs])
        return pending()
      },
      refresh: async () => {
        events.push('refresh')
      },
      read: async () => {
        events.push('read')
        return FRESH_NOTES
      },
      changelogUrl: 'https://example.test/changelog',
    })

    const result = await getReleaseNotes()
    expect(result).toEqual({ type: 'notes', notes: FRESH_NOTES })
    if (result.type !== 'notes') throw new Error('expected notes')
    expect(result.notes).toBe(FRESH_NOTES)
    expect(events).toEqual([['timeout', 500], 'refresh', 'read'])
  })

  test('falls back to cached notes when refresh rejects', async () => {
    const events: string[] = []
    const getReleaseNotes = createGetReleaseNotesUseCase({
      createTimeout: () => pending(),
      refresh: async () => {
        events.push('refresh')
        throw new Error('offline')
      },
      read: async () => {
        events.push('read')
        return CACHED_NOTES
      },
      changelogUrl: 'https://example.test/changelog',
    })

    expect(await getReleaseNotes()).toEqual({
      type: 'notes',
      notes: CACHED_NOTES,
    })
    expect(events).toEqual(['refresh', 'read'])
  })

  test('falls back while an unfinished refresh loses the timeout race', async () => {
    const events: string[] = []
    const getReleaseNotes = createGetReleaseNotesUseCase({
      createTimeout: () => Promise.reject(new Error('Timeout')),
      refresh: () => {
        events.push('refresh')
        return pending()
      },
      read: async () => {
        events.push('read')
        return CACHED_NOTES
      },
      changelogUrl: 'https://example.test/changelog',
    })

    expect(await getReleaseNotes()).toEqual({
      type: 'notes',
      notes: CACHED_NOTES,
    })
    expect(events).toEqual(['refresh', 'read'])
  })

  test('reads the cache again when the post-refresh read is empty', async () => {
    const events: string[] = []
    let reads = 0
    const getReleaseNotes = createGetReleaseNotesUseCase({
      createTimeout: () => pending(),
      refresh: async () => {
        events.push('refresh')
      },
      read: async () => {
        reads++
        events.push(`read:${reads}`)
        return reads === 1 ? [] : CACHED_NOTES
      },
      changelogUrl: 'https://example.test/changelog',
    })

    expect(await getReleaseNotes()).toEqual({
      type: 'notes',
      notes: CACHED_NOTES,
    })
    expect(events).toEqual(['refresh', 'read:1', 'read:2'])
  })

  test('retries through the cached path when the first read throws', async () => {
    let reads = 0
    const getReleaseNotes = createGetReleaseNotesUseCase({
      createTimeout: () => pending(),
      refresh: async () => {},
      read: async () => {
        reads++
        if (reads === 1) throw new Error('first read failed')
        return CACHED_NOTES
      },
      changelogUrl: 'https://example.test/changelog',
    })

    expect(await getReleaseNotes()).toEqual({
      type: 'notes',
      notes: CACHED_NOTES,
    })
    expect(reads).toBe(2)
  })

  test('returns the established changelog link when both reads are empty', async () => {
    let reads = 0
    const getReleaseNotes = createGetReleaseNotesUseCase({
      createTimeout: () => pending(),
      refresh: async () => {},
      read: async () => {
        reads++
        return []
      },
      changelogUrl: 'https://example.test/changelog',
    })

    expect(await getReleaseNotes()).toEqual({
      type: 'link',
      url: 'https://example.test/changelog',
    })
    expect(reads).toBe(2)
  })

  test('does not swallow failure from the final cached read', async () => {
    const getReleaseNotes = createGetReleaseNotesUseCase({
      createTimeout: () => pending(),
      refresh: async () => {
        throw new Error('offline')
      },
      read: async () => {
        throw new Error('cache unavailable')
      },
      changelogUrl: 'https://example.test/changelog',
    })

    await expect(getReleaseNotes()).rejects.toThrow('cache unavailable')
  })
})
