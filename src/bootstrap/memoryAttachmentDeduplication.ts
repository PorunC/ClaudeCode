import { filterDuplicateMemoryAttachments as filterMemoryAttachments } from '../application/conversation/filterMemoryAttachments.js'
import type { FileStateCache } from '../utils/fileStateCache.js'

type RelevantMemory = {
  path: string
  content: string
  mtimeMs: number
  limit?: number
}

type RuntimeAttachment = {
  type: string
}

/** Bind memory attachment deduplication to the session file-state cache. */
export function filterDuplicateMemoryAttachments<
  Attachment extends RuntimeAttachment,
>(
  attachments: readonly Attachment[],
  readFileState: Pick<FileStateCache, 'has' | 'set'>,
): Attachment[] {
  return filterMemoryAttachments<Attachment, RelevantMemory>(attachments, {
    getMemories(attachment) {
      return attachment.type === 'relevant_memories'
        ? (attachment as Attachment & { memories: RelevantMemory[] }).memories
        : null
    },
    isMemoryCached: path => readFileState.has(path),
    recordMemory(memory) {
      readFileState.set(memory.path, {
        content: memory.content,
        timestamp: memory.mtimeMs,
        offset: undefined,
        limit: memory.limit,
      })
    },
    withMemories: (attachment, memories) =>
      ({ ...attachment, memories }) as Attachment,
  })
}
