import { describe, expect, test } from 'bun:test'
import { selectUncachedMemories } from './memoryAttachmentDeduplication.js'

describe('memory attachment deduplication policy', () => {
  test('keeps uncached memories in input order without collapsing duplicates', () => {
    const first = { path: '/memory/new.md', content: 'first' }
    const duplicate = { path: '/memory/new.md', content: 'second' }
    const cached = { path: '/memory/cached.md', content: 'cached' }

    expect(
      selectUncachedMemories(
        [first, cached, duplicate],
        new Set(['/memory/cached.md']),
      ),
    ).toEqual([first, duplicate])
  })
})
