import type { ClaudeAILimits } from '../../domain/rateLimits/model.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../../services/analytics/index.js'

export type QuotaStatusAnalytics = {
  status: string
  unifiedRateLimitFallbackAvailable: boolean
  hoursTillReset: number
}

export type QuotaAnalyticsDependencies = {
  nowSeconds(): number
  recordStatusChange(metadata: QuotaStatusAnalytics): void
}

const defaultDependencies: QuotaAnalyticsDependencies = {
  nowSeconds: () => Date.now() / 1000,
  recordStatusChange: metadata => {
    logEvent('tengu_claudeai_limits_status_changed', {
      ...metadata,
      status:
        metadata.status as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    })
  },
}

/** Record the established quota status-change analytics payload. */
export function recordQuotaStatusChange(
  limits: ClaudeAILimits,
  dependencies: QuotaAnalyticsDependencies = defaultDependencies,
): void {
  const hoursTillReset = Math.round(
    (limits.resetsAt ? limits.resetsAt - dependencies.nowSeconds() : 0) /
      (60 * 60),
  )
  dependencies.recordStatusChange({
    status: limits.status,
    unifiedRateLimitFallbackAvailable:
      limits.unifiedRateLimitFallbackAvailable,
    hoursTillReset,
  })
}
