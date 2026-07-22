import { mkdir, writeFile } from 'fs/promises'
import { join } from 'path'
import type { InsightsReportStore } from '../../application/insights/insightsReportStore.js'

export type InsightsReportStoreSystem = Readonly<{
  getClaudeConfigHomeDirectory(): string
  makeDirectory(path: string): Promise<void>
  writeUtf8(path: string, content: string, mode: number): Promise<void>
}>

const fileSystem: Omit<
  InsightsReportStoreSystem,
  'getClaudeConfigHomeDirectory'
> = {
  makeDirectory: async path => {
    await mkdir(path, { recursive: true })
  },
  writeUtf8: async (path, content, mode) => {
    await writeFile(path, content, { encoding: 'utf-8', mode })
  },
}

export function createInsightsReportStore(
  getClaudeConfigHomeDirectory: () => string,
  overrides: Partial<
    Omit<InsightsReportStoreSystem, 'getClaudeConfigHomeDirectory'>
  > = {},
): InsightsReportStore {
  const system: InsightsReportStoreSystem = {
    getClaudeConfigHomeDirectory,
    ...fileSystem,
    ...overrides,
  }

  function getDataDirectory(): string {
    return join(system.getClaudeConfigHomeDirectory(), 'usage-data')
  }

  return {
    async saveHtmlReport(html: string): Promise<string> {
      try {
        await system.makeDirectory(getDataDirectory())
      } catch {
        // Preserve the legacy write attempt after directory errors.
      }
      const reportPath = join(getDataDirectory(), 'report.html')
      await system.writeUtf8(reportPath, html, 0o600)
      return reportPath
    },
  }
}
