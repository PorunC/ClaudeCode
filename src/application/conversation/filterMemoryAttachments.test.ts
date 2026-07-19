import { describe, expect, test } from 'bun:test'
import {
  filterDuplicateMemoryAttachments,
  type MemoryAttachmentDeduplicationDependencies,
} from './filterMemoryAttachments.js'

type Memory = { path: string; content: string }
type Attachment =
  | { type: 'ordinary'; label: string }
  | { type: 'relevant_memories'; memories: Memory[] }

describe('memory attachment deduplication application flow', () => {
  test('snapshots cache state before recording survivors', () => {
    const trace: string[] = []
    const cached = new Set(['/memory/cached.md'])
    const dependencies: MemoryAttachmentDeduplicationDependencies<
      Attachment,
      Memory
    > = {
      getMemories(attachment) {
        return attachment.type === 'relevant_memories'
          ? attachment.memories
          : null
      },
      isMemoryCached(path) {
        trace.push(`has:${path}`)
        return cached.has(path)
      },
      recordMemory(memory) {
        trace.push(`record:${memory.content}`)
        cached.add(memory.path)
      },
      withMemories(attachment, memories) {
        trace.push(`project:${memories.length}`)
        return { ...attachment, memories }
      },
    }
    const ordinary: Attachment = { type: 'ordinary', label: 'kept' }

    const result = filterDuplicateMemoryAttachments(
      [
        ordinary,
        {
          type: 'relevant_memories',
          memories: [
            { path: '/memory/cached.md', content: 'cached' },
            { path: '/memory/new.md', content: 'first' },
            { path: '/memory/new.md', content: 'duplicate' },
          ],
        },
        {
          type: 'relevant_memories',
          memories: [{ path: '/memory/new.md', content: 'later' }],
        },
        { type: 'relevant_memories', memories: [] },
      ],
      dependencies,
    )

    expect(result).toEqual([
      ordinary,
      {
        type: 'relevant_memories',
        memories: [
          { path: '/memory/new.md', content: 'first' },
          { path: '/memory/new.md', content: 'duplicate' },
        ],
      },
    ])
    expect(result[0]).toBe(ordinary)
    expect(trace).toEqual([
      'has:/memory/cached.md',
      'has:/memory/new.md',
      'has:/memory/new.md',
      'record:first',
      'record:duplicate',
      'project:2',
      'has:/memory/new.md',
    ])
  })
})
