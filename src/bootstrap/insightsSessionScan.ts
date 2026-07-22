import {
  createScanInsightsSessions,
  type ScanInsightsSessions,
} from '../application/insights/scanInsightsSessions.js'
import { insightsSessionSource } from '../infrastructure/insights/insightsSessionSource.js'

export const scanInsightsSessions: ScanInsightsSessions =
  createScanInsightsSessions(insightsSessionSource)
