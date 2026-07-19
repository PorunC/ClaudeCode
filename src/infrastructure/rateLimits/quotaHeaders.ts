import type {
  OverageDisabledReason,
  RawUtilization,
  RateLimitType,
} from '../../domain/rateLimits/model.js'
import type {
  QuotaClaimSnapshot,
  QuotaSnapshot,
} from '../../domain/rateLimits/quotaPolicy.js'

type HeaderReader = Pick<globalThis.Headers, 'get'>

export type ParsedQuotaHeaders = {
  snapshot: QuotaSnapshot
  rawUtilization: RawUtilization
  cachedOverageDisabledReason: string | null
}

function numberWhenPresent(value: string | null): number | undefined {
  return value !== null ? Number(value) : undefined
}

function numberWhenTruthy(value: string | null): number | undefined {
  return value ? Number(value) : undefined
}

/** Read Anthropic quota headers into a transport-neutral Domain snapshot. */
export function parseQuotaHeaders(
  headers: HeaderReader,
  capturedAtSeconds: number = Date.now() / 1000,
): ParsedQuotaHeaders {
  const fiveHourUtilization = headers.get(
    'anthropic-ratelimit-unified-5h-utilization',
  )
  const fiveHourReset = headers.get('anthropic-ratelimit-unified-5h-reset')
  const sevenDayUtilization = headers.get(
    'anthropic-ratelimit-unified-7d-utilization',
  )
  const sevenDayReset = headers.get('anthropic-ratelimit-unified-7d-reset')
  const overageUtilization = headers.get(
    'anthropic-ratelimit-unified-overage-utilization',
  )
  const overageReset = headers.get('anthropic-ratelimit-unified-overage-reset')

  const rawUtilization: RawUtilization = {}
  if (fiveHourUtilization !== null && fiveHourReset !== null) {
    rawUtilization.five_hour = {
      utilization: Number(fiveHourUtilization),
      resets_at: Number(fiveHourReset),
    }
  }
  if (sevenDayUtilization !== null && sevenDayReset !== null) {
    rawUtilization.seven_day = {
      utilization: Number(sevenDayUtilization),
      resets_at: Number(sevenDayReset),
    }
  }

  const claims: QuotaClaimSnapshot[] = [
    {
      rateLimitType: 'five_hour',
      surpassedThreshold: numberWhenPresent(
        headers.get('anthropic-ratelimit-unified-5h-surpassed-threshold'),
      ),
      warningUtilization: numberWhenTruthy(fiveHourUtilization),
      warningResetsAt: numberWhenTruthy(fiveHourReset),
      ...(fiveHourUtilization !== null && fiveHourReset !== null
        ? {
            timeWindow: {
              utilization: Number(fiveHourUtilization),
              resetsAt: Number(fiveHourReset),
            },
          }
        : {}),
    },
    {
      rateLimitType: 'seven_day',
      surpassedThreshold: numberWhenPresent(
        headers.get('anthropic-ratelimit-unified-7d-surpassed-threshold'),
      ),
      warningUtilization: numberWhenTruthy(sevenDayUtilization),
      warningResetsAt: numberWhenTruthy(sevenDayReset),
      ...(sevenDayUtilization !== null && sevenDayReset !== null
        ? {
            timeWindow: {
              utilization: Number(sevenDayUtilization),
              resetsAt: Number(sevenDayReset),
            },
          }
        : {}),
    },
    {
      rateLimitType: 'overage',
      surpassedThreshold: numberWhenPresent(
        headers.get('anthropic-ratelimit-unified-overage-surpassed-threshold'),
      ),
      warningUtilization: numberWhenTruthy(overageUtilization),
      warningResetsAt: numberWhenTruthy(overageReset),
    },
  ]

  const status =
    (headers.get('anthropic-ratelimit-unified-status') as
      | QuotaSnapshot['status']
      | null) || 'allowed'
  const resetsAt = numberWhenTruthy(
    headers.get('anthropic-ratelimit-unified-reset'),
  )
  const rateLimitType = headers.get(
    'anthropic-ratelimit-unified-representative-claim',
  ) as RateLimitType | null
  const overageStatus = headers.get(
    'anthropic-ratelimit-unified-overage-status',
  ) as QuotaSnapshot['overageStatus'] | null
  const overageResetsAt = numberWhenTruthy(overageReset)
  const overageDisabledReasonHeader = headers.get(
    'anthropic-ratelimit-unified-overage-disabled-reason',
  )
  const overageDisabledReason = overageDisabledReasonHeader as
    | OverageDisabledReason
    | null

  return {
    rawUtilization,
    cachedOverageDisabledReason: overageDisabledReasonHeader ?? null,
    snapshot: {
      status,
      resetsAt,
      unifiedRateLimitFallbackAvailable:
        headers.get('anthropic-ratelimit-unified-fallback') === 'available',
      ...(rateLimitType && { rateLimitType }),
      ...(overageStatus && { overageStatus }),
      ...(overageResetsAt && {
        overageResetsAt,
      }),
      ...(overageDisabledReason && {
        overageDisabledReason,
      }),
      capturedAtSeconds,
      claims,
    },
  }
}
