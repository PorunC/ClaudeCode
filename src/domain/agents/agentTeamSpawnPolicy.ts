const AGENT_TEAMS_PLAN_ERROR = 'Agent Teams is not yet available on your plan.'
const NESTED_TEAMMATE_ERROR =
  'Teammates cannot spawn other teammates — the team roster is flat. To spawn a subagent instead, omit the `name` parameter.'
const IN_PROCESS_BACKGROUND_ERROR =
  'In-process teammates cannot spawn background agents. Use run_in_background=false for synchronous subagents.'

export function resolveAgentTeamName(input: {
  teamsEnabled: boolean
  requestedTeamName?: string
  currentTeamName?: string
}): string | undefined {
  if (!input.teamsEnabled) {
    if (input.requestedTeamName) {
      throw new Error(AGENT_TEAMS_PLAN_ERROR)
    }
    return undefined
  }

  return input.requestedTeamName || input.currentTeamName
}

export function validateNestedAgentTeamSpawn(input: {
  teamName?: string
  isTeammate: boolean
  hasSpawnName: boolean
}): void {
  if (input.isTeammate && input.teamName && input.hasSpawnName) {
    throw new Error(NESTED_TEAMMATE_ERROR)
  }
}

export function validateInProcessAgentBackgroundRequest(input: {
  teamName?: string
  isInProcessTeammate: boolean
  runInBackground: boolean
}): void {
  if (input.isInProcessTeammate && input.teamName && input.runInBackground) {
    throw new Error(IN_PROCESS_BACKGROUND_ERROR)
  }
}

export function validateInProcessAgentDefinitionBackground(input: {
  teamName?: string
  isInProcessTeammate: boolean
  agentType: string
  definitionRequestsBackground: boolean
}): void {
  if (
    input.isInProcessTeammate &&
    input.teamName &&
    input.definitionRequestsBackground
  ) {
    throw new Error(
      `In-process teammates cannot spawn background agents. Agent '${input.agentType}' has background: true in its definition.`,
    )
  }
}
