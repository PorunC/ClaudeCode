import type { InsightsModelQuery } from '../application/ports/insightsModel.js'
import { insightsModelClient } from '../infrastructure/insights/insightsModelClient.js'

export const insightsModelRuntime: InsightsModelQuery = insightsModelClient
