import type {
  ClaudeAILimits,
  RawUtilization,
} from '../../domain/rateLimits/model.js'

export type InterpretedQuotaHeaders = {
  limits: ClaudeAILimits
  rawUtilization: RawUtilization
  cachedExtraUsageDisabledReason: string | null
}

export type QuotaStateUpdateDependencies<Headers> = {
  shouldProcessRateLimits(): boolean
  interpretHeaders(headers: Headers): InterpretedQuotaHeaders
  getCurrentLimits(): ClaudeAILimits
  setRawUtilization(utilization: RawUtilization): void
  cacheExtraUsageDisabledReason(reason: string | null): void
  areLimitsEqual(current: ClaudeAILimits, next: ClaudeAILimits): boolean
  publishLimits(limits: ClaudeAILimits): void
  reportFailure(error: unknown): void
}

export type QuotaErrorInput<Headers> = {
  status: number | undefined
  headers?: Headers | null
}

const DEFAULT_LIMITS: ClaudeAILimits = {
  status: 'allowed',
  unifiedRateLimitFallbackAvailable: false,
  isUsingOverage: false,
}

/** Apply a successful response's quota headers in the established side-effect order. */
export function updateQuotaStateFromHeaders<Headers>(
  dependencies: QuotaStateUpdateDependencies<Headers>,
  headers: Headers,
): void {
  if (!dependencies.shouldProcessRateLimits()) {
    dependencies.setRawUtilization({})
    const current = dependencies.getCurrentLimits()
    if (current.status !== 'allowed' || current.resetsAt) {
      dependencies.publishLimits({ ...DEFAULT_LIMITS })
    }
    return
  }

  const update = dependencies.interpretHeaders(headers)
  dependencies.setRawUtilization(update.rawUtilization)
  dependencies.cacheExtraUsageDisabledReason(
    update.cachedExtraUsageDisabledReason,
  )

  const current = dependencies.getCurrentLimits()
  if (!dependencies.areLimitsEqual(current, update.limits)) {
    dependencies.publishLimits(update.limits)
  }
}

/** Apply a rate-limit API error while keeping parsing and persistence behind ports. */
export function updateQuotaStateFromError<Headers>(
  dependencies: QuotaStateUpdateDependencies<Headers>,
  error: QuotaErrorInput<Headers>,
): void {
  if (!dependencies.shouldProcessRateLimits() || error.status !== 429) return

  try {
    let nextLimits = { ...dependencies.getCurrentLimits() }
    if (error.headers) {
      const update = dependencies.interpretHeaders(error.headers)
      dependencies.setRawUtilization(update.rawUtilization)
      nextLimits = update.limits
      dependencies.cacheExtraUsageDisabledReason(
        update.cachedExtraUsageDisabledReason,
      )
    }
    nextLimits.status = 'rejected'

    const current = dependencies.getCurrentLimits()
    if (!dependencies.areLimitsEqual(current, nextLimits)) {
      dependencies.publishLimits(nextLimits)
    }
  } catch (error) {
    dependencies.reportFailure(error)
  }
}
