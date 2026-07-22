import {
  createShareInsightsReport,
  type ShareInsightsReportResult,
} from '../application/insights/shareReport.js'
import { reportUploader } from '../infrastructure/insights/reportUploader.js'

export type InsightsReportSharingRuntime = Readonly<{
  shareReport(localPath: string):
    | ShareInsightsReportResult
    | { kind: 'disabled' }
}>

export type InsightsReportSharingComposition = Readonly<{
  getUserType(): string | undefined
  getUsername(): string
  now(): Date
  uploadReport(localPath: string, s3Path: string): void
}>

export function createInsightsReportSharingRuntime(
  composition: InsightsReportSharingComposition,
): InsightsReportSharingRuntime {
  const shareInsightsReport = createShareInsightsReport({
    now: composition.now,
    getUsername: composition.getUsername,
    uploadReport: composition.uploadReport,
  })
  return {
    shareReport(localPath) {
      if (composition.getUserType() !== 'ant') return { kind: 'disabled' }
      return shareInsightsReport(localPath)
    },
  }
}

export const insightsReportSharingRuntime =
  createInsightsReportSharingRuntime({
    getUserType: () => process.env.USER_TYPE,
    getUsername: () =>
      process.env.SAFEUSER || process.env.USER || 'unknown',
    now: () => new Date(),
    uploadReport: reportUploader.uploadReport,
  })
