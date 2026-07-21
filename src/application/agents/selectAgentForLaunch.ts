import { resolveAgentLaunchRoute } from '../../domain/agents/agentSelectionPolicy.js'

export type SelectableAgent = {
  agentType: string
}

export type AgentSelectionDependencies<Agent, PermissionContext> = {
  filterDeniedAgents(
    agents: Agent[],
    context: PermissionContext,
    agentToolName: string,
  ): Agent[]
  getDenyRuleForAgent(
    context: PermissionContext,
    agentToolName: string,
    agentType: string,
  ): { source?: string } | null
}

export type AgentSelectionResult<Agent> = {
  selectedAgent: Agent
  isForkPath: boolean
}

/** Select the launch target without loading permission or agent infrastructure. */
export function selectAgentForLaunch<
  Agent extends SelectableAgent,
  PermissionContext,
>(input: {
  requestedAgentType?: string
  forkSubagentEnabled: boolean
  generalPurposeAgentType: string
  forkAgent: Agent
  activeAgents: Agent[]
  allowedAgentTypes?: readonly string[]
  permissionContext: PermissionContext
  agentToolName: string
  dependencies: AgentSelectionDependencies<Agent, PermissionContext>
}): AgentSelectionResult<Agent> {
  const route = resolveAgentLaunchRoute({
    requestedAgentType: input.requestedAgentType,
    forkSubagentEnabled: input.forkSubagentEnabled,
    generalPurposeAgentType: input.generalPurposeAgentType,
  })

  if (route.kind === 'fork') {
    return { selectedAgent: input.forkAgent, isForkPath: true }
  }

  const candidates = input.allowedAgentTypes
    ? input.activeAgents.filter(agent =>
        input.allowedAgentTypes!.includes(agent.agentType),
      )
    : input.activeAgents
  const agents = input.dependencies.filterDeniedAgents(
    candidates,
    input.permissionContext,
    input.agentToolName,
  )
  const selectedAgent = agents.find(
    agent => agent.agentType === route.agentType,
  )
  if (selectedAgent) {
    return { selectedAgent, isForkPath: false }
  }

  const agentExistsButDenied = input.activeAgents.some(
    agent => agent.agentType === route.agentType,
  )
  if (agentExistsButDenied) {
    const denyRule = input.dependencies.getDenyRuleForAgent(
      input.permissionContext,
      input.agentToolName,
      route.agentType,
    )
    throw new Error(
      `Agent type '${route.agentType}' has been denied by permission rule '${input.agentToolName}(${route.agentType})' from ${denyRule?.source ?? 'settings'}.`,
    )
  }

  throw new Error(
    `Agent type '${route.agentType}' not found. Available agents: ${agents.map(agent => agent.agentType).join(', ')}`,
  )
}
