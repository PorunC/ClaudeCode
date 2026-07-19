export type MemoryAttachmentCandidate = Readonly<{ path: string }>

/** Select memories whose paths were absent from the cache snapshot. */
export function selectUncachedMemories<
  Memory extends MemoryAttachmentCandidate,
>(
  memories: readonly Memory[],
  cachedPaths: ReadonlySet<string>,
): Memory[] {
  return memories.filter(memory => !cachedPaths.has(memory.path))
}
