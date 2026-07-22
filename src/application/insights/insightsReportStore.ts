export type InsightsReportStore = Readonly<{
  saveHtmlReport(html: string): Promise<string>
}>
