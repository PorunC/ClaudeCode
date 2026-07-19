import {
  projectGitContext,
  projectSystemContext,
  projectUserContext,
  shouldLoadClaudeMemory,
  type GitContextSnapshot,
} from '../../domain/context/conversationContext.js'

type DiagnosticMetadata = Record<string, string | number | boolean>

export type ContextDiagnostics = {
  now(): number
  log(
    level: 'info' | 'error',
    event: string,
    metadata?: DiagnosticMetadata,
  ): void
}

export type GitStatusDependencies = {
  diagnostics: ContextDiagnostics
  isTestEnvironment(): boolean
  isGitRepository(): Promise<boolean>
  readSnapshot(): Promise<GitContextSnapshot>
  reportError(error: unknown): void
}

export async function loadGitStatus(
  dependencies: GitStatusDependencies,
): Promise<string | null> {
  if (dependencies.isTestEnvironment()) return null

  const startTime = dependencies.diagnostics.now()
  dependencies.diagnostics.log('info', 'git_status_started')

  const isGitStart = dependencies.diagnostics.now()
  const isGit = await dependencies.isGitRepository()
  dependencies.diagnostics.log('info', 'git_is_git_check_completed', {
    duration_ms: dependencies.diagnostics.now() - isGitStart,
    is_git: isGit,
  })

  if (!isGit) {
    dependencies.diagnostics.log('info', 'git_status_skipped_not_git', {
      duration_ms: dependencies.diagnostics.now() - startTime,
    })
    return null
  }

  try {
    const gitCommandsStart = dependencies.diagnostics.now()
    const snapshot = await dependencies.readSnapshot()
    dependencies.diagnostics.log('info', 'git_commands_completed', {
      duration_ms: dependencies.diagnostics.now() - gitCommandsStart,
      status_length: snapshot.status.length,
    })

    const projected = projectGitContext(snapshot)
    dependencies.diagnostics.log('info', 'git_status_completed', {
      duration_ms: dependencies.diagnostics.now() - startTime,
      truncated: projected.statusWasTruncated,
    })
    return projected.content
  } catch (error) {
    dependencies.diagnostics.log('error', 'git_status_failed', {
      duration_ms: dependencies.diagnostics.now() - startTime,
    })
    dependencies.reportError(error)
    return null
  }
}

export type SystemContextDependencies = {
  diagnostics: ContextDiagnostics
  shouldSkipGitStatus(): boolean
  getGitStatus(): Promise<string | null>
  isCacheBreakerEnabled(): boolean
  getSystemPromptInjection(): string | null
}

export async function loadSystemContext(
  dependencies: SystemContextDependencies,
): Promise<Record<string, string>> {
  const startTime = dependencies.diagnostics.now()
  dependencies.diagnostics.log('info', 'system_context_started')

  const gitStatus = dependencies.shouldSkipGitStatus()
    ? null
    : await dependencies.getGitStatus()
  const cacheBreakerEnabled = dependencies.isCacheBreakerEnabled()
  const injection = cacheBreakerEnabled
    ? dependencies.getSystemPromptInjection()
    : null

  dependencies.diagnostics.log('info', 'system_context_completed', {
    duration_ms: dependencies.diagnostics.now() - startTime,
    has_git_status: gitStatus !== null,
    has_injection: injection !== null,
  })

  return projectSystemContext({
    gitStatus,
    cacheBreakerEnabled,
    injection,
  })
}

export type UserContextDependencies = {
  diagnostics: ContextDiagnostics
  isClaudeMemoryDisabled(): boolean
  isBareMode(): boolean
  hasAdditionalDirectories(): boolean
  loadClaudeMemory(): Promise<string | null>
  cacheClaudeMemory(content: string | null): void
  getCurrentDate(): string
}

export async function loadUserContext(
  dependencies: UserContextDependencies,
): Promise<Record<string, string>> {
  const startTime = dependencies.diagnostics.now()
  dependencies.diagnostics.log('info', 'user_context_started')

  const disabledByEnvironment = dependencies.isClaudeMemoryDisabled()
  const bareMode = disabledByEnvironment
    ? false
    : dependencies.isBareMode()
  const hasAdditionalDirectories =
    !disabledByEnvironment && bareMode
      ? dependencies.hasAdditionalDirectories()
      : false
  const shouldLoadMemory = shouldLoadClaudeMemory({
    disabledByEnvironment,
    bareMode,
    hasAdditionalDirectories,
  })
  const claudeMd = shouldLoadMemory
    ? await dependencies.loadClaudeMemory()
    : null

  dependencies.cacheClaudeMemory(claudeMd || null)
  dependencies.diagnostics.log('info', 'user_context_completed', {
    duration_ms: dependencies.diagnostics.now() - startTime,
    claudemd_length: claudeMd?.length ?? 0,
    claudemd_disabled: !shouldLoadMemory,
  })

  return projectUserContext({
    claudeMd,
    currentDate: dependencies.getCurrentDate(),
  })
}
