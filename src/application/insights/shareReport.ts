import {
  buildInsightsReportShareTarget,
  formatInsightsReportTimestamp,
  type InsightsReportShareTarget,
} from '../../domain/insights/reportSharing.js'

export type ShareInsightsReportResult =
  | { kind: 'uploaded'; target: InsightsReportShareTarget }
  | { kind: 'upload-failed'; target: InsightsReportShareTarget }

export type ShareInsightsReportDependencies = Readonly<{
  now(): Date
  getUsername(): string
  uploadReport(localPath: string, s3Path: string): void
}>

export type ShareInsightsReport = (
  localPath: string,
) => ShareInsightsReportResult

/** Upload a generated report while retaining its target for fallback text. */
export function createShareInsightsReport(
  dependencies: ShareInsightsReportDependencies,
): ShareInsightsReport {
  return function shareInsightsReport(
    localPath: string,
  ): ShareInsightsReportResult {
    const timestamp = formatInsightsReportTimestamp(dependencies.now())
    const username = dependencies.getUsername()
    const target = buildInsightsReportShareTarget(username, timestamp)
    try {
      dependencies.uploadReport(localPath, target.s3Path)
      return { kind: 'uploaded', target }
    } catch {
      return { kind: 'upload-failed', target }
    }
  }
}
