import { expect, test } from 'bun:test'
import { insightsModelRuntime } from './insightsModel.js'

test('composes the insights model port outside the command', async () => {
  expect(insightsModelRuntime.run).toBeFunction()
  const [bootstrapSource, generationSource, commandSource, clientSource] =
    await Promise.all([
      Bun.file(new URL('./insightsModel.ts', import.meta.url)).text(),
      Bun.file(new URL('./insightsGeneration.ts', import.meta.url)).text(),
      Bun.file(new URL('../commands/insights.ts', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../infrastructure/insights/insightsModelClient.ts',
          import.meta.url,
        ),
      ).text(),
    ])
  expect(bootstrapSource).toContain('insightsModelClient')
  expect(generationSource).toContain('insightsModelRuntime')
  expect(generationSource).toContain('createInsightsGenerationRuntime')
  expect(commandSource).toContain('insightsGenerationRuntime.generateInsights')
  expect(commandSource).not.toContain('insightsModelRuntime.run(')
  expect(commandSource).not.toContain('queryWithModel')
  expect(commandSource).not.toContain('asSystemPrompt')
  expect(clientSource).toContain("from '../../services/api/claude.js'")
})
