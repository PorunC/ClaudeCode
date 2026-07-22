import { expect, test } from 'bun:test'
import { insightsCacheRuntime } from './insightsCache.js'

test('composes lazy insights cache persistence outside the command', async () => {
  expect(insightsCacheRuntime.getFacetsDirectory()).toContain(
    'usage-data/facets',
  )

  const [bootstrapSource, commandSource] = await Promise.all([
    Bun.file(new URL('./insightsCache.ts', import.meta.url)).text(),
    Bun.file(new URL('../commands/insights.ts', import.meta.url)).text(),
  ])
  expect(bootstrapSource).toContain(
    'createInsightsCache(\n  getClaudeConfigHomeDir,\n)',
  )
  expect(commandSource).toContain('insightsCacheRuntime.loadFacets')
  expect(commandSource).toContain('insightsCacheRuntime.loadSessionMeta')
  expect(commandSource).not.toContain('await readFile(facetPath')
  expect(commandSource).not.toContain('await unlink(facetPath')
  expect(commandSource).not.toContain('function isValidSessionFacets')
})
