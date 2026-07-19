import type { ClaudeAILimits } from '../../domain/rateLimits/model.js'
export type {
  ClaudeAILimits,
  OverageDisabledReason,
  QuotaStatus,
  RateLimitType,
} from '../../domain/rateLimits/model.js'

export let currentLimits: ClaudeAILimits = {
  status: 'allowed',
  unifiedRateLimitFallbackAvailable: false,
  isUsingOverage: false,
}

type StatusChangeListener = (limits: ClaudeAILimits) => void

export const statusListeners: Set<StatusChangeListener> = new Set()

export function getCurrentClaudeAiLimits(): ClaudeAILimits {
  return currentLimits
}

export function subscribeClaudeAiLimits(
  listener: StatusChangeListener,
): () => void {
  statusListeners.add(listener)
  return () => statusListeners.delete(listener)
}

export function publishClaudeAiLimits(limits: ClaudeAILimits): void {
  currentLimits = limits
  statusListeners.forEach(listener => listener(limits))
}
