import { randomUUID } from 'crypto'
import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import type { BaseHookInput } from '../application/hooks/createBaseHookInput.js'
import { createSessionLifecycleHookExecutors } from '../application/hooks/executeSessionLifecycleHooks.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import {
  createInitialUserMessageMailbox,
  runSessionStartHooks,
  runSetupHooks,
  type SessionLifecycleDependencies,
  type SessionStartHooksOptions,
  type SessionStartSource,
  type SetupHookTrigger,
} from '../application/hooks/sessionLifecycle.js'
import type { AgentHookQuery } from '../application/ports/agentHook.js'
import type { ToolUseContext } from '../Tool.js'
import type { HookResultMessage } from '../types/message.js'
import { createAttachmentMessage } from '../infrastructure/messages/createAttachmentMessage.js'
import { logForDebugging } from '../utils/debug.js'
import { withDiagnosticsTiming } from '../utils/diagLogs.js'
import { isBareMode } from '../utils/envUtils.js'
import { updateWatchPaths } from '../utils/hooks/fileChangedWatcher.js'
import { shouldAllowManagedHooksOnly } from '../utils/hooks/hooksConfigSnapshot.js'
import {
  createProductionAgentHookExecutor,
  type AgentHookModuleLoader,
  type QueryModuleLoader,
} from './agentHookExecutor.js'
import { createBaseHookInput } from './baseHookInput.js'
import { executeHooksInRepl } from './hooksInRepl.js'
import { logError } from '../utils/log.js'
import { loadPluginHooks } from '../utils/plugins/loadPluginHooks.js'
import { getMainThreadAgentType } from './state.js'

const initialUserMessageMailbox = createInitialUserMessageMailbox()

const loadAgentHookQuery: QueryModuleLoader<ToolUseContext> = async () => {
  const module = await import('../query.js')
  return {
    query: module.query as unknown as AgentHookQuery<ToolUseContext>,
  }
}
const loadAgentHookExecutor: AgentHookModuleLoader<ToolUseContext> = async () => {
  const module = await import('../utils/hooks/execAgentHook.js')
  return { createAgentHookExecutor: module.createAgentHookExecutor }
}
const agentHookExecutor = createProductionAgentHookExecutor(
  loadAgentHookQuery,
  loadAgentHookExecutor,
)

export const { executeSessionStartHooks, executeSetupHooks } =
  createSessionLifecycleHookExecutors<BaseHookInput, AggregatedHookResult>({
    createBaseHookInput: sessionId =>
      createBaseHookInput(undefined, sessionId),
    createToolUseId: randomUUID,
    executeHooks: input =>
      executeHooksInRepl({ ...input, agentHookExecutor }),
    defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
  })

const dependencies: SessionLifecycleDependencies<HookResultMessage> = {
  isBareMode,
  shouldAllowManagedHooksOnly,
  loadPluginHooks: withDiagnostics =>
    withDiagnostics
      ? withDiagnosticsTiming('load_plugin_hooks', () => loadPluginHooks())
      : loadPluginHooks(),
  executeSessionStart: input =>
    executeSessionStartHooks(
      input.source,
      input.sessionId,
      input.agentType,
      input.model,
      undefined,
      undefined,
      input.forceSyncExecution,
    ),
  executeSetup: input =>
    executeSetupHooks(
      input.trigger,
      undefined,
      undefined,
      input.forceSyncExecution,
    ),
  getMainThreadAgentType,
  updateWatchPaths,
  createAdditionalContextMessage: (hookName, contexts) =>
    createAttachmentMessage({
      type: 'hook_additional_context',
      content: contexts,
      hookName,
      toolUseID: hookName,
      hookEvent: hookName,
    }) as HookResultMessage,
  initialUserMessageMailbox,
  logDebug: logForDebugging,
  reportError: logError,
}

export function takeInitialUserMessage(): string | undefined {
  return initialUserMessageMailbox.take()
}

// Do not add warmup work here: this path is startup-sensitive.
export function processSessionStartHooks(
  source: SessionStartSource,
  options: SessionStartHooksOptions = {},
): Promise<HookResultMessage[]> {
  return runSessionStartHooks(source, options, dependencies)
}

export function processSetupHooks(
  trigger: SetupHookTrigger,
  options: { forceSyncExecution?: boolean } = {},
): Promise<HookResultMessage[]> {
  return runSetupHooks(trigger, options, dependencies)
}
