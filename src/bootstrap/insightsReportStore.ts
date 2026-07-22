import type { InsightsReportStore } from '../application/insights/insightsReportStore.js'
import { createInsightsReportStore } from '../infrastructure/insights/insightsReportStore.js'
import { getClaudeConfigHomeDir } from '../utils/envUtils.js'

/** Resolve the configured data directory only when a report is persisted. */
export const insightsReportStore: InsightsReportStore =
  createInsightsReportStore(getClaudeConfigHomeDir)
