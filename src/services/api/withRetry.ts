// Compatibility facade for the historical API retry service path.
export {
  getDefaultMaxRetries,
  withRetry,
} from '../../bootstrap/apiRetry.js'
export {
  CannotRetryError,
  FallbackTriggeredError,
  type RetryContext,
} from '../../domain/api/retryPolicy.js'
export {
  isApi529Error as is529Error,
} from '../../infrastructure/api/retryErrorInspection.js'
export {
  parseMaxTokensContextOverflowError,
} from '../../shared/errors/apiErrorRules.js'
export {
  BASE_DELAY_MS,
  getRetryDelay,
} from '../../shared/retry/backoff.js'
