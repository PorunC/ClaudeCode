import type { Continue } from './queryTransitions.js'

/** Mutable state carried between application query-loop iterations. */
export type QueryState<
  MessageType,
  ToolUseContextType,
  AutoCompactTrackingType,
  ToolUseSummaryType,
> = {
  messages: MessageType[]
  toolUseContext: ToolUseContextType
  autoCompactTracking: AutoCompactTrackingType | undefined
  maxOutputTokensRecoveryCount: number
  hasAttemptedReactiveCompact: boolean
  maxOutputTokensOverride: number | undefined
  pendingToolUseSummary: Promise<ToolUseSummaryType | null> | undefined
  stopHookActive: boolean | undefined
  turnCount: number
  transition: Continue | undefined
}

export type QueryStateInput<MessageType, ToolUseContextType> = {
  messages: MessageType[]
  toolUseContext: ToolUseContextType
  maxOutputTokensOverride?: number
}

/** Create the deterministic initial state for a new query loop. */
export function createQueryState<
  MessageType,
  ToolUseContextType,
  AutoCompactTrackingType,
  ToolUseSummaryType,
>(
  input: QueryStateInput<MessageType, ToolUseContextType>,
): QueryState<
  MessageType,
  ToolUseContextType,
  AutoCompactTrackingType,
  ToolUseSummaryType
> {
  return {
    messages: input.messages,
    toolUseContext: input.toolUseContext,
    autoCompactTracking: undefined,
    maxOutputTokensRecoveryCount: 0,
    hasAttemptedReactiveCompact: false,
    maxOutputTokensOverride: input.maxOutputTokensOverride,
    pendingToolUseSummary: undefined,
    stopHookActive: undefined,
    turnCount: 1,
    transition: undefined,
  }
}
