// Compatibility facade for restored callers using the historical service path.
export {
  countMessagesTokensWithAPI,
  countTokensViaHaikuFallback,
  countTokensWithAPI,
} from '../bootstrap/apiTokenCounting.js'
export {
  roughTokenCountEstimationForMessage,
  roughTokenCountEstimationForMessages,
} from '../bootstrap/roughTokenEstimation.js'
export {
  bytesPerTokenForFileType,
  roughTokenCountEstimation,
  roughTokenCountEstimationForFileType,
} from '../shared/text/tokenEstimation.js'
