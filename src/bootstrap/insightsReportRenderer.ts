import type { InsightResults } from '../application/insights/insightModels.js'
import type { AggregatedData } from '../domain/insights/aggregation.js'
import { renderInsightsReport } from '../presentation/insights/renderInsightsReport.js'
import { jsonStringify } from '../utils/slowOperations.js'
import { insightsContext } from './insightsContext.js'

export type InsightsReportRendererComposition = Readonly<{
  isTeamFeedbackEnabled(): boolean
  stringifyJson(value: unknown): string
}>

export type InsightsReportRenderer = (
  data: AggregatedData,
  insights: InsightResults,
) => string

/** Bind dynamic feature gates and operational JSON logging to the renderer. */
export function createInsightsReportRenderer(
  composition: InsightsReportRendererComposition,
): InsightsReportRenderer {
  return (data, insights) =>
    renderInsightsReport(data, insights, {
      includeTeamFeedback: composition.isTeamFeedbackEnabled(),
      stringifyJson: composition.stringifyJson,
    })
}

export const renderComposedInsightsReport = createInsightsReportRenderer({
  isTeamFeedbackEnabled: insightsContext.isAnt,
  stringifyJson: jsonStringify,
})
