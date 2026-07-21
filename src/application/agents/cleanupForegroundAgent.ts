export type ForegroundAgentCleanupResult = {
  worktreePath?: string
  worktreeBranch?: string
}

export type ForegroundAgentTaskNotification = {
  type: 'system'
  subtype: 'task_notification'
  task_id: string
  tool_use_id?: string
  status: 'failed' | 'stopped' | 'completed'
  output_file: string
  summary: string
  usage: {
    total_tokens: number
    tool_uses: number
    duration_ms: number
  }
}

export type ForegroundAgentCleanupDependencies<State, Tracker> = {
  clearToolUi(): void
  stopSummarization(): void
  unregisterForeground(
    taskId: string,
    setState: (update: (previous: State) => State) => void,
  ): void
  getProgressUpdate(tracker: Tracker): {
    tokenCount: number
    toolUseCount: number
  }
  enqueueSdkEvent(event: ForegroundAgentTaskNotification): void
  clearAgentSkills(agentId: string): void
  clearAgentDump(agentId: string): void
  cancelAutoBackground(): void
  now(): number
  cleanupWorktree(): Promise<ForegroundAgentCleanupResult>
}

export type CleanupForegroundAgentInput<State, Tracker> = {
  foregroundTaskId?: string
  wasBackgrounded: boolean
  syncAgentError?: Error
  wasAborted: boolean
  syncTracker: Tracker
  agentStartTime: number
  description: string
  toolUseId?: string
  agentId: string
  rootSetAppState: (update: (previous: State) => State) => void
  dependencies: ForegroundAgentCleanupDependencies<State, Tracker>
}

/** Close the foreground task scope without owning task/UI implementations. */
export async function cleanupForegroundAgent<State, Tracker>(
  input: CleanupForegroundAgentInput<State, Tracker>,
): Promise<ForegroundAgentCleanupResult> {
  const {
    foregroundTaskId,
    wasBackgrounded,
    syncAgentError,
    wasAborted,
    syncTracker,
    agentStartTime,
    description,
    toolUseId,
    agentId,
    rootSetAppState,
    dependencies,
  } = input

  dependencies.clearToolUi()
  dependencies.stopSummarization()

  if (foregroundTaskId) {
    dependencies.unregisterForeground(foregroundTaskId, rootSetAppState)
    if (!wasBackgrounded) {
      const progress = dependencies.getProgressUpdate(syncTracker)
      dependencies.enqueueSdkEvent({
        type: 'system',
        subtype: 'task_notification',
        task_id: foregroundTaskId,
        tool_use_id: toolUseId,
        status: syncAgentError ? 'failed' : wasAborted ? 'stopped' : 'completed',
        output_file: '',
        summary: description,
        usage: {
          total_tokens: progress.tokenCount,
          tool_uses: progress.toolUseCount,
          duration_ms: dependencies.now() - agentStartTime,
        },
      })
    }
  }

  dependencies.clearAgentSkills(agentId)
  if (!wasBackgrounded) {
    dependencies.clearAgentDump(agentId)
  }
  dependencies.cancelAutoBackground()

  if (wasBackgrounded) return {}
  return dependencies.cleanupWorktree()
}
