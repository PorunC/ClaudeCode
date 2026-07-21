export type AgentGroupParsedInput = {
  description?: string
  subagent_type?: string
  run_in_background?: boolean
  name?: string
}

export type AgentGroupToolUse<TProgress> = {
  id: string
  input: unknown
  isResolved: boolean
  isError: boolean
  progressMessages: TProgress[]
  outputStatus?: string
}

export type AgentGroupItem<TColor> = {
  id: string
  agentType: string
  description: string | undefined
  toolUseCount: number
  tokens: number | null
  isResolved: boolean
  isError: boolean
  isAsync: boolean
  color: TColor | undefined
  descriptionColor: TColor | undefined
  lastToolInfo: string | null
  taskDescription: string | undefined
  name: string | undefined
}

export type AgentGroupViewModel<TColor> = {
  agents: AgentGroupItem<TColor>[]
  anyUnresolved: boolean
  anyError: boolean
  allComplete: boolean
  allSameType: boolean
  commonType: string | null
  allAsync: boolean
}

export type AgentGroupModelDependencies<TProgress, TColor> = {
  parseInput(input: unknown):
    | { success: true; data: AgentGroupParsedInput }
    | { success: false }
  calculateStats(progressMessages: TProgress[]): {
    toolUseCount: number
    tokens: number | null
  }
  selectLastToolInfo(progressMessages: TProgress[]): string | null
  getColor(subagentType: string): TColor | undefined
  generalPurposeAgentType: string
}

export function getAgentDisplayType(
  input: AgentGroupParsedInput | undefined,
  generalPurposeAgentType: string,
): string {
  if (
    input?.subagent_type &&
    input.subagent_type !== generalPurposeAgentType
  ) {
    return input.subagent_type === 'worker'
      ? 'Agent'
      : input.subagent_type
  }
  return 'Agent'
}

export function buildAgentGroupViewModel<TProgress, TColor>(
  toolUses: AgentGroupToolUse<TProgress>[],
  dependencies: AgentGroupModelDependencies<TProgress, TColor>,
): AgentGroupViewModel<TColor> {
  const agents = toolUses.map(toolUse => {
    const stats = dependencies.calculateStats(toolUse.progressMessages)
    const lastToolInfo = dependencies.selectLastToolInfo(
      toolUse.progressMessages,
    )
    const parsedInput = dependencies.parseInput(toolUse.input)
    const isTeammateSpawn = toolUse.outputStatus === 'teammate_spawned'

    let agentType: string
    let description: string | undefined
    let color: TColor | undefined
    let descriptionColor: TColor | undefined
    let taskDescription: string | undefined
    if (isTeammateSpawn && parsedInput.success && parsedInput.data.name) {
      agentType = `@${parsedInput.data.name}`
      const subagentType = parsedInput.data.subagent_type
      const isCustomType = isCustomAgentType(
        subagentType,
        dependencies.generalPurposeAgentType,
      )
      description = isCustomType ? subagentType : undefined
      taskDescription = parsedInput.data.description
      descriptionColor = isCustomType
        ? dependencies.getColor(subagentType)
        : undefined
    } else {
      agentType = parsedInput.success
        ? getAgentDisplayType(
            parsedInput.data,
            dependencies.generalPurposeAgentType,
          )
        : 'Agent'
      description = parsedInput.success
        ? parsedInput.data.description
        : undefined
      color =
        parsedInput.success && parsedInput.data.subagent_type
          ? dependencies.getColor(parsedInput.data.subagent_type)
          : undefined
    }

    const launchedAsAsync =
      parsedInput.success &&
      'run_in_background' in parsedInput.data &&
      parsedInput.data.run_in_background === true
    const backgroundedMidExecution =
      toolUse.outputStatus === 'async_launched' ||
      toolUse.outputStatus === 'remote_launched'

    return {
      id: toolUse.id,
      agentType,
      description,
      toolUseCount: stats.toolUseCount,
      tokens: stats.tokens,
      isResolved: toolUse.isResolved,
      isError: toolUse.isError,
      isAsync:
        launchedAsAsync || backgroundedMidExecution || isTeammateSpawn,
      color,
      descriptionColor,
      lastToolInfo,
      taskDescription,
      name: parsedInput.success ? parsedInput.data.name : undefined,
    }
  })

  const anyUnresolved = toolUses.some(toolUse => !toolUse.isResolved)
  const anyError = toolUses.some(toolUse => toolUse.isError)
  const allSameType =
    agents.length > 0 &&
    agents.every(agent => agent.agentType === agents[0]?.agentType)
  const commonType =
    allSameType && agents[0]?.agentType !== 'Agent'
      ? agents[0]?.agentType
      : null

  return {
    agents,
    anyUnresolved,
    anyError,
    allComplete: !anyUnresolved,
    allSameType,
    commonType,
    allAsync: agents.every(agent => agent.isAsync),
  }
}

function isCustomAgentType(
  subagentType: string | undefined,
  generalPurposeAgentType: string,
): subagentType is string {
  return (
    !!subagentType &&
    subagentType !== generalPurposeAgentType &&
    subagentType !== 'worker'
  )
}
