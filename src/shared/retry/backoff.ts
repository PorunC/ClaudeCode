/** Base delay used by API exponential backoff. */
export const BASE_DELAY_MS = 500

/**
 * Calculate an exponential retry delay with bounded jitter.
 *
 * The random source is injectable so callers and tests can make the policy
 * deterministic without changing the default runtime behavior.
 */
export function getRetryDelay(
  attempt: number,
  retryAfterHeader?: string | null,
  maxDelayMs = 32000,
  random: () => number = Math.random,
): number {
  if (retryAfterHeader) {
    const seconds = parseInt(retryAfterHeader, 10)
    if (!isNaN(seconds)) {
      return seconds * 1000
    }
  }

  const baseDelay = Math.min(
    BASE_DELAY_MS * Math.pow(2, attempt - 1),
    maxDelayMs,
  )
  const jitter = random() * 0.25 * baseDelay
  return baseDelay + jitter
}
