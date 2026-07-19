import {
  createSessionPluginHookLoadError,
  getPluginHookLoadErrorMessage,
  getPluginHookLoadGuidance,
} from '../../domain/hooks/pluginHookLoadFailure.js'

export type SessionStartSource =
  | 'startup'
  | 'resume'
  | 'clear'
  | 'compact'

export type SessionStartHooksOptions = {
  sessionId?: string
  agentType?: string
  model?: string
  forceSyncExecution?: boolean
}

export type SetupHookTrigger = 'init' | 'maintenance'

export type LifecycleHookResult<Message> = {
  message?: Message
  additionalContexts?: string[]
  initialUserMessage?: string
  watchPaths?: string[]
}

export type InitialUserMessageMailbox = {
  publish(message: string): void
  take(): string | undefined
}

export function createInitialUserMessageMailbox(): InitialUserMessageMailbox {
  let pending: string | undefined
  return {
    publish(message) {
      pending = message
    },
    take() {
      const message = pending
      pending = undefined
      return message
    },
  }
}

export type SessionLifecycleDependencies<Message> = {
  isBareMode(): boolean
  shouldAllowManagedHooksOnly(): boolean
  loadPluginHooks(withDiagnostics: boolean): Promise<unknown>
  executeSessionStart(input: {
    source: SessionStartSource
    sessionId?: string
    agentType?: string
    model?: string
    forceSyncExecution?: boolean
  }): AsyncIterable<LifecycleHookResult<Message>>
  executeSetup(input: {
    trigger: SetupHookTrigger
    forceSyncExecution?: boolean
  }): AsyncIterable<LifecycleHookResult<Message>>
  getMainThreadAgentType(): string | undefined
  updateWatchPaths(paths: string[]): void
  createAdditionalContextMessage(
    hookName: 'SessionStart' | 'Setup',
    contexts: string[],
  ): Message
  initialUserMessageMailbox: InitialUserMessageMailbox
  logDebug(message: string, options?: { level: 'warn' }): void
  reportError(error: unknown): void
}

export async function runSessionStartHooks<Message>(
  source: SessionStartSource,
  options: SessionStartHooksOptions,
  dependencies: SessionLifecycleDependencies<Message>,
): Promise<Message[]> {
  if (dependencies.isBareMode()) return []

  const hookMessages: Message[] = []
  const additionalContexts: string[] = []
  const allWatchPaths: string[] = []

  if (dependencies.shouldAllowManagedHooksOnly()) {
    dependencies.logDebug(
      'Skipping plugin hooks - allowManagedHooksOnly is enabled',
    )
  } else {
    try {
      await dependencies.loadPluginHooks(true)
    } catch (error) {
      dependencies.reportError(
        createSessionPluginHookLoadError(source, error),
      )
      const errorMessage = getPluginHookLoadErrorMessage(error)
      dependencies.logDebug(
        'Warning: Failed to load plugin hooks. SessionStart hooks from plugins will not execute. ' +
          `Error: ${errorMessage}. ${getPluginHookLoadGuidance(errorMessage)}`,
        { level: 'warn' },
      )
    }
  }

  const agentType =
    options.agentType ?? dependencies.getMainThreadAgentType()
  for await (const hookResult of dependencies.executeSessionStart({
    source,
    sessionId: options.sessionId,
    agentType,
    model: options.model,
    forceSyncExecution: options.forceSyncExecution,
  })) {
    if (hookResult.message) hookMessages.push(hookResult.message)
    if (hookResult.additionalContexts?.length) {
      additionalContexts.push(...hookResult.additionalContexts)
    }
    if (hookResult.initialUserMessage) {
      dependencies.initialUserMessageMailbox.publish(
        hookResult.initialUserMessage,
      )
    }
    if (hookResult.watchPaths?.length) {
      allWatchPaths.push(...hookResult.watchPaths)
    }
  }

  if (allWatchPaths.length > 0) {
    dependencies.updateWatchPaths(allWatchPaths)
  }
  if (additionalContexts.length > 0) {
    hookMessages.push(
      dependencies.createAdditionalContextMessage(
        'SessionStart',
        additionalContexts,
      ),
    )
  }
  return hookMessages
}

export async function runSetupHooks<Message>(
  trigger: SetupHookTrigger,
  options: { forceSyncExecution?: boolean },
  dependencies: SessionLifecycleDependencies<Message>,
): Promise<Message[]> {
  if (dependencies.isBareMode()) return []

  const hookMessages: Message[] = []
  const additionalContexts: string[] = []

  if (dependencies.shouldAllowManagedHooksOnly()) {
    dependencies.logDebug(
      'Skipping plugin hooks - allowManagedHooksOnly is enabled',
    )
  } else {
    try {
      await dependencies.loadPluginHooks(false)
    } catch (error) {
      dependencies.logDebug(
        'Warning: Failed to load plugin hooks. Setup hooks from plugins will not execute. ' +
          `Error: ${getPluginHookLoadErrorMessage(error)}`,
        { level: 'warn' },
      )
    }
  }

  for await (const hookResult of dependencies.executeSetup({
    trigger,
    forceSyncExecution: options.forceSyncExecution,
  })) {
    if (hookResult.message) hookMessages.push(hookResult.message)
    if (hookResult.additionalContexts?.length) {
      additionalContexts.push(...hookResult.additionalContexts)
    }
  }

  if (additionalContexts.length > 0) {
    hookMessages.push(
      dependencies.createAdditionalContextMessage(
        'Setup',
        additionalContexts,
      ),
    )
  }
  return hookMessages
}
