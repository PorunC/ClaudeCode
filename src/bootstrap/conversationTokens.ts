import { estimateContextTokens } from '../application/conversation/contextTokenEstimation.js'
import { calculateAssistantMessageContentLength } from '../domain/conversation/tokenAccounting.js'
import type { AssistantMessage, Message } from '../types/message.js'
import { jsonStringify } from '../utils/slowOperations.js'
import { roughTokenCountEstimationForMessages } from './roughTokenEstimation.js'

/**
 * Measure the current context from the latest API usage plus later messages.
 * This is the canonical threshold check for compaction and session memory.
 */
export function tokenCountWithEstimation(
  messages: readonly Message[],
): number {
  return estimateContextTokens(
    messages,
    input => roughTokenCountEstimationForMessages(input),
  )
}

/** Bind slow-operation-aware serialization to assistant output measurement. */
export function getAssistantMessageContentLength(
  message: AssistantMessage,
): number {
  return calculateAssistantMessageContentLength(message, jsonStringify)
}
