import type { AssistantMessage } from '../types/message.js'
import type { ToolUseContext } from '../Tool.js'
import {
  createStopFailureHookUseCase,
  type StopFailureHookInput,
} from '../application/hooks/runStopFailureHooks.js'
import type { AppState } from '../state/AppStateStore.js'
import { createBaseHookInput } from './baseHookInput.js'
import { hasHookForEvent } from './hookAvailability.js'
import { executeHooksOutsideRepl } from './hooksOutsideRepl.js'
import { getSessionId } from './state.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'

type StopFailureTextBlock = { readonly type: string }

const dependencies = {
  getAppStateReader: (
    context?: ToolUseContext,
  ): (() => AppState) | undefined => context?.getAppState,
  getSessionId,
  hasHookForEvent,
  getMessageContent: (message: AssistantMessage) =>
    (message.message as { content: readonly StopFailureTextBlock[] }).content,
  getError: (message: AssistantMessage) =>
    message.error as string | null | undefined,
  getErrorDetails: (message: AssistantMessage) =>
    message.errorDetails as string | undefined,
  createBaseHookInput: (context?: ToolUseContext) =>
    createBaseHookInput(undefined, undefined, context),
  executeHooks: (input: {
    getAppState?: () => AppState
    hookInput: StopFailureHookInput
    timeoutMs: number
    matchQuery: string
  }) => executeHooksOutsideRepl(input),
  defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
}

export const executeStopFailureHooks = createStopFailureHookUseCase<
  ReturnType<typeof createBaseHookInput>,
  AssistantMessage,
  ToolUseContext,
  AppState
>(dependencies)
