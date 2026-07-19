// Compatibility facade for restored callers using the historical API path.
export {
  CACHE_TTL_1HOUR_MS,
  checkResponseForCacheBreak,
  cleanupAgentTracking,
  notifyCacheDeletion,
  notifyCompaction,
  recordPromptState,
  resetPromptCacheBreakDetection,
  type PromptStateSnapshot,
} from '../../bootstrap/promptCacheBreakDetection.js'
