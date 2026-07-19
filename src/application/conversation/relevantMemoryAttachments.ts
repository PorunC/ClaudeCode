import { extractAgentMentions } from '../../domain/conversation/mentions.js'

export type RelevantMemoryCandidate = Readonly<{
  path: string
  mtimeMs: number
}>

export type SurfacedMemory = Readonly<{
  path: string
  content: string
  mtimeMs: number
  header: string
  limit?: number
}>

export type RelevantMemoryAttachment = {
  type: 'relevant_memories'
  memories: SurfacedMemory[]
}

export type RelevantMemoryAttachmentInput<Agent> = Readonly<{
  content: string
  agents: readonly Agent[]
  readFileState: { has(path: string): boolean }
  recentTools: readonly string[]
  signal: AbortSignal
  alreadySurfaced: ReadonlySet<string>
}>

export type RelevantMemoryAttachmentDependencies<Agent> = Readonly<{
    getAgentMemoryDirectory(agent: Agent): string | undefined
    getAutoMemoryDirectory(): string
    findRelevantMemories(
      input: string,
      directory: string,
      signal: AbortSignal,
      recentTools: readonly string[],
      alreadySurfaced: ReadonlySet<string>,
    ): Promise<readonly RelevantMemoryCandidate[]>
    readMemoriesForSurfacing(
      selected: readonly RelevantMemoryCandidate[],
      signal: AbortSignal,
    ): Promise<readonly SurfacedMemory[]>
  }>

/** Select and project relevant memories without owning filesystem or ranker I/O. */
export async function getRelevantMemoryAttachments<Agent extends { agentType: string }>(
  input: RelevantMemoryAttachmentInput<Agent>,
  dependencies: RelevantMemoryAttachmentDependencies<Agent>,
): Promise<RelevantMemoryAttachment[]> {
  const memoryDirectories = extractAgentMentions(input.content).flatMap(
    mention => {
      const agentType = mention.replace('agent-', '')
      const agent = input.agents.find(item => item.agentType === agentType)
      const directory = agent
        ? dependencies.getAgentMemoryDirectory(agent)
        : undefined
      return directory === undefined ? [] : [directory]
    },
  )
  const directories =
    memoryDirectories.length > 0
      ? memoryDirectories
      : [dependencies.getAutoMemoryDirectory()]

  const allResults = await Promise.all(
    directories.map(directory =>
      dependencies
        .findRelevantMemories(
          input.content,
          directory,
          input.signal,
          input.recentTools,
          input.alreadySurfaced,
        )
        .catch(() => []),
    ),
  )
  const selected = allResults
    .flat()
    .filter(
      candidate =>
        !input.readFileState.has(candidate.path) &&
        !input.alreadySurfaced.has(candidate.path),
    )
    .slice(0, 5)

  const memories = await dependencies.readMemoriesForSurfacing(
    selected,
    input.signal,
  )
  if (memories.length === 0) return []

  return [
    {
      type: 'relevant_memories',
      memories: [...memories],
    },
  ]
}
