import { expect, test } from 'bun:test'
import { scanInsightsSessions } from './insightsSessionScan.js'

test('composes insights scanning outside the report command', async () => {
  expect(scanInsightsSessions).toBeFunction()
  const [bootstrapSource, commandSource, compatibilitySource] =
    await Promise.all([
      Bun.file(new URL('./insightsSessionScan.ts', import.meta.url)).text(),
      Bun.file(new URL('../commands/insights.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/sessionStorage.ts', import.meta.url)).text(),
    ])

  expect(bootstrapSource).toContain(
    'createScanInsightsSessions(insightsSessionSource)',
  )
  expect(commandSource).toContain('await scanInsightsSessions()')
  expect(commandSource).not.toContain('await readdir(projectsDir')
  expect(commandSource).not.toContain('setImmediate(resolve)')
  expect(compatibilitySource).toContain(
    "from '../infrastructure/session/sessionFileMetadata.js'",
  )
  expect(compatibilitySource).toContain(
    'export { getSessionFilesWithMtime }',
  )
})
