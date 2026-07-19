import type {
  ClaudeAILimits,
  OverageDisabledReason,
  QuotaStatus,
  RateLimitType,
} from './model.js'

export type QuotaClaimSnapshot = {
  rateLimitType: RateLimitType
  surpassedThreshold?: number
  warningUtilization?: number
  warningResetsAt?: number
  timeWindow?: {
    utilization: number
    resetsAt: number
  }
}

export type QuotaSnapshot = {
  status: QuotaStatus
  resetsAt?: number
  unifiedRateLimitFallbackAvailable: boolean
  rateLimitType?: RateLimitType
  overageStatus?: QuotaStatus
  overageResetsAt?: number
  overageDisabledReason?: OverageDisabledReason
  capturedAtSeconds: number
  claims: readonly QuotaClaimSnapshot[]
}

type EarlyWarningThreshold = {
  utilization: number
  timePct: number
}

type EarlyWarningConfig = {
  rateLimitType: RateLimitType
  windowSeconds: number
  thresholds: readonly EarlyWarningThreshold[]
}

const EARLY_WARNING_CONFIGS: readonly EarlyWarningConfig[] = [
  {
    rateLimitType: 'five_hour',
    windowSeconds: 5 * 60 * 60,
    thresholds: [{ utilization: 0.9, timePct: 0.72 }],
  },
  {
    rateLimitType: 'seven_day',
    windowSeconds: 7 * 24 * 60 * 60,
    thresholds: [
      { utilization: 0.75, timePct: 0.6 },
      { utilization: 0.5, timePct: 0.35 },
      { utilization: 0.25, timePct: 0.15 },
    ],
  },
]

export function computeTimeProgress(
  resetsAt: number,
  windowSeconds: number,
  nowSeconds: number,
): number {
  const windowStart = resetsAt - windowSeconds
  const elapsed = nowSeconds - windowStart
  return Math.max(0, Math.min(1, elapsed / windowSeconds))
}

function getHeaderBasedEarlyWarning(
  snapshot: QuotaSnapshot,
): ClaudeAILimits | null {
  for (const claim of snapshot.claims) {
    if (claim.surpassedThreshold === undefined) continue
    return {
      status: 'allowed_warning',
      resetsAt: claim.warningResetsAt,
      rateLimitType: claim.rateLimitType,
      utilization: claim.warningUtilization,
      unifiedRateLimitFallbackAvailable:
        snapshot.unifiedRateLimitFallbackAvailable,
      isUsingOverage: false,
      surpassedThreshold: claim.surpassedThreshold,
    }
  }
  return null
}

function getTimeRelativeEarlyWarning(
  snapshot: QuotaSnapshot,
): ClaudeAILimits | null {
  for (const config of EARLY_WARNING_CONFIGS) {
    const window = snapshot.claims.find(
      claim => claim.rateLimitType === config.rateLimitType,
    )?.timeWindow
    if (!window) continue

    const timeProgress = computeTimeProgress(
      window.resetsAt,
      config.windowSeconds,
      snapshot.capturedAtSeconds,
    )
    const shouldWarn = config.thresholds.some(
      threshold =>
        window.utilization >= threshold.utilization &&
        timeProgress <= threshold.timePct,
    )
    if (!shouldWarn) continue

    return {
      status: 'allowed_warning',
      resetsAt: window.resetsAt,
      rateLimitType: config.rateLimitType,
      utilization: window.utilization,
      unifiedRateLimitFallbackAvailable:
        snapshot.unifiedRateLimitFallbackAvailable,
      isUsingOverage: false,
    }
  }
  return null
}

/** Derive quota state from a side-effect-free snapshot of response headers. */
export function deriveClaudeAiLimits(snapshot: QuotaSnapshot): ClaudeAILimits {
  const isUsingOverage =
    snapshot.status === 'rejected' &&
    (snapshot.overageStatus === 'allowed' ||
      snapshot.overageStatus === 'allowed_warning')

  let finalStatus: QuotaStatus = snapshot.status
  if (snapshot.status === 'allowed' || snapshot.status === 'allowed_warning') {
    const earlyWarning =
      getHeaderBasedEarlyWarning(snapshot) ??
      getTimeRelativeEarlyWarning(snapshot)
    if (earlyWarning) return earlyWarning
    finalStatus = 'allowed'
  }

  return {
    status: finalStatus,
    resetsAt: snapshot.resetsAt,
    unifiedRateLimitFallbackAvailable:
      snapshot.unifiedRateLimitFallbackAvailable,
    ...(snapshot.rateLimitType && { rateLimitType: snapshot.rateLimitType }),
    ...(snapshot.overageStatus && { overageStatus: snapshot.overageStatus }),
    ...(snapshot.overageResetsAt && {
      overageResetsAt: snapshot.overageResetsAt,
    }),
    ...(snapshot.overageDisabledReason && {
      overageDisabledReason: snapshot.overageDisabledReason,
    }),
    isUsingOverage,
  }
}
