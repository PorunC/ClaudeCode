import { describe, expect, test } from 'bun:test'
import * as legacy from '../utils/attachments.js'
import { FileStateCache } from '../utils/fileStateCache.js'
import * as composed from './memoryAttachmentDeduplication.js'

describe('memory attachment deduplication composition', () => {
  test('preserves the historical attachment facade identity', () => {
    expect(legacy.filterDuplicateMemoryAttachments).toBe(
      composed.filterDuplicateMemoryAttachments,
    )
  })

  test('uses normalized cache paths and records the established file state', () => {
    const cache = new FileStateCache(10, 10_000)
    cache.set('/workspace/memory/cached.md', {
      content: 'existing',
      timestamp: 1,
      offset: undefined,
      limit: undefined,
    })
    const attachments = [
      {
        type: 'relevant_memories',
        memories: [
          {
            path: '/workspace/memory/../memory/cached.md',
            content: 'hidden',
            mtimeMs: 2,
          },
          {
            path: '/workspace/memory/new.md',
            content: 'visible',
            mtimeMs: 3,
            limit: 12,
          },
        ],
      },
    ]

    expect(
      composed.filterDuplicateMemoryAttachments(attachments, cache),
    ).toEqual([
      {
        type: 'relevant_memories',
        memories: [
          {
            path: '/workspace/memory/new.md',
            content: 'visible',
            mtimeMs: 3,
            limit: 12,
          },
        ],
      },
    ])
    expect(cache.get('/workspace/memory/new.md')).toEqual({
      content: 'visible',
      timestamp: 3,
      offset: undefined,
      limit: 12,
    })
  })
})
