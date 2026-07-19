// Compatibility facade for restored callers using the historical service path.
export {
  RATE_LIMIT_ERROR_PREFIXES,
  isRateLimitErrorMessage,
  type RateLimitMessage,
} from '../presentation/rateLimits/rateLimitMessages.js'
export {
  getRateLimitErrorMessage,
  getRateLimitMessage,
  getRateLimitWarning,
  getUsingOverageText,
} from '../bootstrap/rateLimitMessages.js'
