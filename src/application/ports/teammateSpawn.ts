export type SpawnOutput = {
  teammate_id: string
  agent_id: string
  agent_type?: string
  model?: string
  name: string
  color?: string
  tmux_session_name: string
  tmux_window_name: string
  tmux_pane_id: string
  team_name?: string
  is_splitpane?: boolean
  plan_mode_required?: boolean
}

export type SpawnTeammateConfig = {
  name: string
  prompt: string
  team_name?: string
  cwd?: string
  use_splitpane?: boolean
  plan_mode_required?: boolean
  model?: string
  agent_type?: string
  description?: string
  /** request_id of the API call whose response contained the tool_use that
   * spawned this teammate. Threaded through to TeammateAgentContext for
   * lineage tracing on tengu_api_* events. */
  invokingRequestId?: string
}

export type SpawnTeammate<Context> = (
  config: SpawnTeammateConfig,
  context: Context,
) => Promise<{ data: SpawnOutput }>
