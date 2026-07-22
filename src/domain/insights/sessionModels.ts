export type SessionMeta = {
  session_id: string
  project_path: string
  start_time: string
  duration_minutes: number
  user_message_count: number
  assistant_message_count: number
  tool_counts: Record<string, number>
  languages: Record<string, number>
  git_commits: number
  git_pushes: number
  input_tokens: number
  output_tokens: number
  first_prompt: string
  summary?: string
  user_interruptions: number
  user_response_times: number[]
  tool_errors: number
  tool_error_categories: Record<string, number>
  uses_task_agent: boolean
  uses_mcp: boolean
  uses_web_search: boolean
  uses_web_fetch: boolean
  lines_added: number
  lines_removed: number
  files_modified: number
  message_hours: number[]
  user_message_timestamps: string[]
}

export type SessionFacets = {
  session_id: string
  underlying_goal: string
  goal_categories: Record<string, number>
  outcome: string
  user_satisfaction_counts: Record<string, number>
  claude_helpfulness: string
  session_type: string
  friction_counts: Record<string, number>
  friction_detail: string
  primary_success: string
  brief_summary: string
  user_instructions_to_claude?: string[]
}

export type LiteSessionInfo = {
  sessionId: string
  path: string
  mtime: number
  size: number
}

export function isValidSessionFacets(
  value: unknown,
): value is SessionFacets {
  if (!value || typeof value !== 'object') return false
  const facets = value as Record<string, unknown>
  return (
    typeof facets.underlying_goal === 'string' &&
    typeof facets.outcome === 'string' &&
    typeof facets.brief_summary === 'string' &&
    facets.goal_categories !== null &&
    typeof facets.goal_categories === 'object' &&
    facets.user_satisfaction_counts !== null &&
    typeof facets.user_satisfaction_counts === 'object' &&
    facets.friction_counts !== null &&
    typeof facets.friction_counts === 'object'
  )
}
