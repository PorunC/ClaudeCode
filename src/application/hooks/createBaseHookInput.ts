export type BaseHookAgentInfo = Readonly<{
  agentId?: string
  agentType?: string
}>

export type BaseHookInput = {
  session_id: string
  transcript_path: string
  cwd: string
  permission_mode?: string
  agent_id?: string
  agent_type?: string
}

export type BaseHookInputDependencies = Readonly<{
  getSessionId(): string
  getMainThreadAgentType(): string | undefined
  getTranscriptPathForSession(sessionId: string): string
  getCwd(): string
}>

/** Build the common hook payload from injected session and path readers. */
export function createBaseHookInput(
  dependencies: BaseHookInputDependencies,
  permissionMode?: string,
  sessionId?: string,
  agentInfo?: BaseHookAgentInfo,
): BaseHookInput {
  const resolvedSessionId = sessionId ?? dependencies.getSessionId()
  // A subagent's type takes precedence over the main session's --agent flag.
  // agent_id remains the signal that distinguishes subagent hook calls.
  const resolvedAgentType =
    agentInfo?.agentType ?? dependencies.getMainThreadAgentType()

  return {
    session_id: resolvedSessionId,
    transcript_path: dependencies.getTranscriptPathForSession(resolvedSessionId),
    cwd: dependencies.getCwd(),
    permission_mode: permissionMode,
    agent_id: agentInfo?.agentId,
    agent_type: resolvedAgentType,
  }
}
