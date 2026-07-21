export type MemoryFolderScope = 'user' | 'project' | 'local'

export type ResolvedAgentMemory = Readonly<{
  agentType: string
  scope: MemoryFolderScope
  path: string
}>

export type MemoryFolderOption =
  | Readonly<{ kind: 'auto-memory'; path: string }>
  | Readonly<{ kind: 'team-memory'; path: string }>
  | Readonly<{
      kind: 'agent-memory'
      path: string
      agentType: string
      scope: MemoryFolderScope
    }>

export type MemoryFolderOptionsInput =
  | Readonly<{ autoMemoryEnabled: false }>
  | Readonly<{
      autoMemoryEnabled: true
      autoMemoryPath: string
      teamMemoryPath?: string
      agentMemories: readonly ResolvedAgentMemory[]
    }>

/** Select semantic folder entries in their established display order. */
export function buildMemoryFolderOptions(
  input: MemoryFolderOptionsInput,
): MemoryFolderOption[] {
  if (!input.autoMemoryEnabled) return []

  return [
    { kind: 'auto-memory', path: input.autoMemoryPath },
    ...(input.teamMemoryPath === undefined
      ? []
      : [{ kind: 'team-memory' as const, path: input.teamMemoryPath }]),
    ...input.agentMemories.map(memory => ({
      kind: 'agent-memory' as const,
      path: memory.path,
      agentType: memory.agentType,
      scope: memory.scope,
    })),
  ]
}
