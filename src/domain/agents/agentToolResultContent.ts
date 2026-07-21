export type AgentToolTextContent = {
  type: 'text'
  text: string
}

export type AgentToolResultContentInput =
  | AgentToolTeammateSpawnedResult
  | AgentToolRemoteLaunchedResult
  | AgentToolAsyncLaunchedResult
  | AgentToolCompletedResult

export type AgentToolResultContentDependencies = {
  fileReadToolName: string
  bashToolName: string
  isOneShotBuiltinAgentType: (agentType: string) => boolean
}

type AgentToolTeammateSpawnedResult = {
  status: 'teammate_spawned'
  teammate_id: string
  name: string
  team_name?: string
}

type AgentToolRemoteLaunchedResult = {
  status: 'remote_launched'
  taskId: string
  sessionUrl: string
  outputFile: string
}

type AgentToolAsyncLaunchedResult = {
  status: 'async_launched'
  agentId: string
  outputFile: string
  canReadOutputFile?: boolean
}

type AgentToolCompletedResult = {
  status: 'completed'
  agentId: string
  agentType?: string
  content: AgentToolTextContent[]
  totalToolUseCount: number
  totalDurationMs: number
  totalTokens: number
  worktreePath?: string
  worktreeBranch?: string
}

function textContent(text: string): AgentToolTextContent[] {
  return [{ type: 'text', text }]
}

/** Build the model-facing content for an Agent tool result. */
export function buildAgentToolResultContent(
  data: AgentToolResultContentInput,
  dependencies: AgentToolResultContentDependencies,
): AgentToolTextContent[] {
  switch (data.status) {
    case 'teammate_spawned':
      return textContent(`Spawned successfully.
agent_id: ${data.teammate_id}
name: ${data.name}
team_name: ${data.team_name}
The agent is now running and will receive instructions via mailbox.`)

    case 'remote_launched':
      return textContent(`Remote agent launched in CCR.
taskId: ${data.taskId}
session_url: ${data.sessionUrl}
output_file: ${data.outputFile}
The agent is running remotely. You will be notified automatically when it completes.
Briefly tell the user what you launched and end your response.`)

    case 'async_launched': {
      const prefix = `Async agent launched successfully.
agentId: ${data.agentId} (internal ID - do not mention to user. Use SendMessage with to: '${data.agentId}' to continue this agent.)
The agent is working in the background. You will be notified automatically when it completes.`
      const instructions = data.canReadOutputFile
        ? `Do not duplicate this agent's work — avoid working with the same files or topics it is using. Work on non-overlapping tasks, or briefly tell the user what you launched and end your response.
output_file: ${data.outputFile}
If asked, you can check progress before completion by using ${dependencies.fileReadToolName} or ${dependencies.bashToolName} tail on the output file.`
        : `Briefly tell the user what you launched and end your response. Do not generate any other text — agent results will arrive in a subsequent message.`
      return textContent(`${prefix}
${instructions}`)
    }

    case 'completed': {
      const worktreeInfoText = data.worktreePath
        ? `\nworktreePath: ${data.worktreePath}\nworktreeBranch: ${data.worktreeBranch}`
        : ''
      // Keep a visible marker when an agent returned no text, so the parent
      // model has an explicit result to react to.
      const contentOrMarker =
        data.content.length > 0
          ? data.content
          : textContent('(Subagent completed but returned no output.)')

      if (
        data.agentType &&
        dependencies.isOneShotBuiltinAgentType(data.agentType) &&
        !worktreeInfoText
      ) {
        return contentOrMarker
      }

      return [
        ...contentOrMarker,
        {
          type: 'text',
          text: `agentId: ${data.agentId} (use SendMessage with to: '${data.agentId}' to continue this agent)${worktreeInfoText}
<usage>total_tokens: ${data.totalTokens}
tool_uses: ${data.totalToolUseCount}
duration_ms: ${data.totalDurationMs}</usage>`,
        },
      ]
    }
  }

  const unexpected = data as { status: string }
  throw new Error(`Unexpected agent tool result status: ${unexpected.status}`)
}
