import {
  extractSessionFacets,
  type FacetExtractionDependencies,
} from '../application/insights/extractSessionFacets.js'
import {
  generateParallelInsights,
  type ParallelInsightsDependencies,
} from '../application/insights/generateParallelInsights.js'
import type { InsightResults } from '../application/insights/insightModels.js'
import type { AggregatedData } from '../domain/insights/aggregation.js'
import type { SessionFacets } from '../domain/insights/sessionModels.js'
import type { LogOption } from '../types/logs.js'
import { toError } from '../utils/errors.js'
import { logError } from '../utils/log.js'
import { getDefaultOpusModel } from '../utils/model/model.js'
import { jsonParse, jsonStringify } from '../utils/slowOperations.js'
import { insightsModelRuntime } from './insightsModel.js'
import { insightsContext } from './insightsContext.js'

export type InsightsGenerationRuntime = Readonly<{
  extractFacets(log: LogOption, sessionId: string): Promise<SessionFacets | null>
  generateInsights(
    data: AggregatedData,
    facets: Map<string, SessionFacets>,
  ): Promise<InsightResults>
}>

export type InsightsGenerationComposition = FacetExtractionDependencies &
  ParallelInsightsDependencies

export function createInsightsGenerationRuntime(
  dependencies: InsightsGenerationComposition,
): InsightsGenerationRuntime {
  return {
    extractFacets: (log, sessionId) =>
      extractSessionFacets(log, sessionId, dependencies),
    generateInsights: (data, facets) =>
      generateParallelInsights(data, facets, dependencies),
  }
}

const productionDependencies: InsightsGenerationComposition = {
  query: insightsModelRuntime,
  getAnalysisModel: getDefaultOpusModel,
  getInsightsModel: getDefaultOpusModel,
  parseJson: text => jsonParse(text),
  stringifyJson: (value, _replacer, space) => jsonStringify(value, null, space),
  formatError: error => toError(error).message,
  reportError: message => logError(new Error(message)),
  includeInternalSections: insightsContext.isAntAtLoad,
}

export const insightsGenerationRuntime = createInsightsGenerationRuntime(
  productionDependencies,
)
