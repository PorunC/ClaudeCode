import type { InsightsCache } from '../application/insights/insightsCache.js'
import { createInsightsCache } from '../infrastructure/insights/insightsCache.js'
import { getClaudeConfigHomeDir } from '../utils/envUtils.js'

/** Lazily resolve the config home so entrypoints may still override it. */
export const insightsCacheRuntime: InsightsCache = createInsightsCache(
  getClaudeConfigHomeDir,
)
