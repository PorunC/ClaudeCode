import {
  buildMemoryFolderOptions,
  type MemoryFolderOption,
  type MemoryFolderScope,
  type ResolvedAgentMemory,
} from '../../domain/memory/memoryFolderOptions.js'

export type MemoryFolderAgent = Readonly<{
  agentType: string
  memory?: MemoryFolderScope
}>

export type MemoryFolderOptionsDependencies = Readonly<{
  isAutoMemoryEnabled(): boolean
  getAutoMemoryPath(): string
  isTeamMemoryEnabled(): boolean
  getTeamMemoryPath(): string
  getAgentMemoryPath(
    agentType: string,
    scope: MemoryFolderScope,
  ): string
}>

export type MemoryFolderOptionsUseCase = Readonly<{
  list(agents: readonly MemoryFolderAgent[]): MemoryFolderOption[]
}>

export type {
  MemoryFolderOption,
  MemoryFolderScope,
} from '../../domain/memory/memoryFolderOptions.js'

/** Resolve gated memory-folder options through explicit runtime ports. */
export function createMemoryFolderOptionsUseCase(
  dependencies: MemoryFolderOptionsDependencies,
): MemoryFolderOptionsUseCase {
  return {
    list(agents) {
      if (!dependencies.isAutoMemoryEnabled()) {
        return buildMemoryFolderOptions({ autoMemoryEnabled: false })
      }

      const autoMemoryPath = dependencies.getAutoMemoryPath()
      const teamMemoryPath = dependencies.isTeamMemoryEnabled()
        ? dependencies.getTeamMemoryPath()
        : undefined
      const agentMemories: ResolvedAgentMemory[] = []
      for (const agent of agents) {
        if (!agent.memory) continue
        agentMemories.push({
          agentType: agent.agentType,
          scope: agent.memory,
          path: dependencies.getAgentMemoryPath(
            agent.agentType,
            agent.memory,
          ),
        })
      }

      return buildMemoryFolderOptions({
        autoMemoryEnabled: true,
        autoMemoryPath,
        teamMemoryPath,
        agentMemories,
      })
    },
  }
}
