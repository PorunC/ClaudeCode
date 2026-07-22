export type InsightsReportShareTarget = Readonly<{
  filename: string
  s3Path: string
  s3Url: string
}>

export function formatInsightsReportTimestamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace('T', '_')
    .slice(0, 15)
}

export function buildInsightsReportShareTarget(
  username: string,
  timestamp: string,
): InsightsReportShareTarget {
  const filename = `${username}_insights_${timestamp}.html`
  return {
    filename,
    s3Path: `s3://anthropic-serve/atamkin/cc-user-reports/${filename}`,
    s3Url: `https://s3-frontend.infra.ant.dev/anthropic-serve/atamkin/cc-user-reports/${filename}`,
  }
}
