const MAX_GIT_STATUS_CHARS = 2000

export type GitContextSnapshot = {
  branch: string
  mainBranch: string
  status: string
  log: string
  userName: string
}

export type ProjectedGitContext = {
  content: string
  statusWasTruncated: boolean
}

export function projectGitContext(
  snapshot: GitContextSnapshot,
): ProjectedGitContext {
  const statusWasTruncated =
    snapshot.status.length > MAX_GIT_STATUS_CHARS
  const status = statusWasTruncated
    ? snapshot.status.substring(0, MAX_GIT_STATUS_CHARS) +
      '\n... (truncated because it exceeds 2k characters. If you need more information, run "git status" using BashTool)'
    : snapshot.status

  return {
    content: [
      'This is the git status at the start of the conversation. Note that this status is a snapshot in time, and will not update during the conversation.',
      `Current branch: ${snapshot.branch}`,
      `Main branch (you will usually use this for PRs): ${snapshot.mainBranch}`,
      ...(snapshot.userName ? [`Git user: ${snapshot.userName}`] : []),
      `Status:\n${status || '(clean)'}`,
      `Recent commits:\n${snapshot.log}`,
    ].join('\n\n'),
    statusWasTruncated,
  }
}

export function shouldLoadClaudeMemory(input: {
  disabledByEnvironment: boolean
  bareMode: boolean
  hasAdditionalDirectories: boolean
}): boolean {
  return (
    !input.disabledByEnvironment &&
    (!input.bareMode || input.hasAdditionalDirectories)
  )
}

export function projectSystemContext(input: {
  gitStatus: string | null
  cacheBreakerEnabled: boolean
  injection: string | null
}): Record<string, string> {
  return {
    ...(input.gitStatus && { gitStatus: input.gitStatus }),
    ...(input.cacheBreakerEnabled && input.injection
      ? { cacheBreaker: `[CACHE_BREAKER: ${input.injection}]` }
      : {}),
  }
}

export function projectUserContext(input: {
  claudeMd: string | null
  currentDate: string
}): Record<string, string> {
  return {
    ...(input.claudeMd && { claudeMd: input.claudeMd }),
    currentDate: `Today's date is ${input.currentDate}.`,
  }
}
