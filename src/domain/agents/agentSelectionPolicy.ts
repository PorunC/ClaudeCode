export type AgentLaunchRoute =
  | { kind: 'fork' }
  | { kind: 'named'; agentType: string }

export function resolveAgentLaunchRoute(input: {
  requestedAgentType?: string
  forkSubagentEnabled: boolean
  generalPurposeAgentType: string
}): AgentLaunchRoute {
  if (input.requestedAgentType !== undefined) {
    return { kind: 'named', agentType: input.requestedAgentType }
  }
  if (input.forkSubagentEnabled) {
    return { kind: 'fork' }
  }
  return { kind: 'named', agentType: input.generalPurposeAgentType }
}
