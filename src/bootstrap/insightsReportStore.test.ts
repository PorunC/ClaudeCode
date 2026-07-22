import { expect, test } from 'bun:test'
import { insightsReportStore } from './insightsReportStore.js'

test('composes HTML report persistence outside the insights command', async () => {
  expect(insightsReportStore.saveHtmlReport).toBeFunction()
  const [bootstrapSource, commandSource] = await Promise.all([
    Bun.file(new URL('./insightsReportStore.ts', import.meta.url)).text(),
    Bun.file(new URL('../commands/insights.ts', import.meta.url)).text(),
  ])

  expect(bootstrapSource).toContain(
    'createInsightsReportStore(getClaudeConfigHomeDir)',
  )
  expect(commandSource).toContain(
    'insightsReportStore.saveHtmlReport(htmlReport)',
  )
  expect(commandSource).not.toContain("from 'fs/promises'")
  expect(commandSource).not.toContain('await mkdir(getDataDir()')
  expect(commandSource).not.toContain('writeFile(htmlPath')
})
