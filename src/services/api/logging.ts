// Compatibility facade for restored callers using the historical API path.
export { EMPTY_USAGE } from './emptyUsage.js'
export type { NonNullableUsage } from '../../entrypoints/sdk/sdkUtilityTypes.js'
export type { GlobalCacheStrategy } from '../../domain/telemetry/apiLogging.js'
export {
  logAPIError,
  logAPIQuery,
  logAPISuccessAndDuration,
} from '../../bootstrap/apiLogging.js'
