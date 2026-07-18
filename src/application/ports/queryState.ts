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

export type QueryStateTransitionInput<
  MessageType,
  ToolUseContextType,
  AutoCompactTrackingType,
  ToolUseSummaryType,
> = {
  messages: MessageType[]
  toolUseContext: ToolUseContextType
  autoCompactTracking: AutoCompactTrackingType | undefined
  turnCount: number
  transition: Continue
  maxOutputTokensRecoveryCount?: number
  hasAttemptedReactiveCompact?: boolean
  maxOutputTokensOverride?: number
  pendingToolUseSummary?: Promise<ToolUseSummaryType | null>
  stopHookActive?: boolean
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

/**
 * Build the next loop state while applying the query loop's reset defaults.
 * Recovery branches opt into preserving fields explicitly; omitted fields are
 * reset to the values used for a fresh turn.
 */
export function advanceQueryState<
  MessageType,
  ToolUseContextType,
  AutoCompactTrackingType,
  ToolUseSummaryType,
>(
  input: QueryStateTransitionInput<
    MessageType,
    ToolUseContextType,
    AutoCompactTrackingType,
    ToolUseSummaryType
  >,
): QueryState<
  MessageType,
  ToolUseContextType,
  AutoCompactTrackingType,
  ToolUseSummaryType
> {
  return {
    messages: input.messages,
    toolUseContext: input.toolUseContext,
    autoCompactTracking: input.autoCompactTracking,
    maxOutputTokensRecoveryCount: input.maxOutputTokensRecoveryCount ?? 0,
    hasAttemptedReactiveCompact: input.hasAttemptedReactiveCompact ?? false,
    maxOutputTokensOverride: input.maxOutputTokensOverride,
    pendingToolUseSummary: input.pendingToolUseSummary,
    stopHookActive: input.stopHookActive,
    turnCount: input.turnCount,
    transition: input.transition,
  }
}
