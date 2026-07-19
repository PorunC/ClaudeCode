export type ToolDefinitionAgentSet<Agent> = {
  activeAgents: Agent[]
  allAgents: Agent[]
}

/** Counts serialized tool definitions without exposing provider composition. */
export type ToolDefinitionTokenCounter<Tool, PermissionContext, Agent> = (
  tools: readonly Tool[],
  getToolPermissionContext: () => Promise<PermissionContext>,
  agentInfo: ToolDefinitionAgentSet<Agent> | null,
  model?: string,
) => Promise<number>
