import { selectUncachedMemories } from '../../domain/conversation/memoryAttachmentDeduplication.js'

export type MemoryAttachmentDeduplicationDependencies<
  Attachment,
  Memory extends { path: string },
> = Readonly<{
  getMemories(attachment: Attachment): readonly Memory[] | null
  isMemoryCached(path: string): boolean
  recordMemory(memory: Memory): void
  withMemories(attachment: Attachment, memories: Memory[]): Attachment
}>

/** Filter relevant-memory attachments, then record only their survivors. */
export function filterDuplicateMemoryAttachments<
  Attachment,
  Memory extends { path: string },
>(
  attachments: readonly Attachment[],
  dependencies: MemoryAttachmentDeduplicationDependencies<
    Attachment,
    Memory
  >,
): Attachment[] {
  const result: Attachment[] = []

  for (const attachment of attachments) {
    const memories = dependencies.getMemories(attachment)
    if (memories === null) {
      result.push(attachment)
      continue
    }

    const cachedPaths = new Set<string>()
    for (const memory of memories) {
      if (dependencies.isMemoryCached(memory.path)) {
        cachedPaths.add(memory.path)
      }
    }

    const filtered = selectUncachedMemories(memories, cachedPaths)
    for (const memory of filtered) dependencies.recordMemory(memory)
    if (filtered.length > 0) {
      result.push(dependencies.withMemories(attachment, filtered))
    }
  }

  return result
}
