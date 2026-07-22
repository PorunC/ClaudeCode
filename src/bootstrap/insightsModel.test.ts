import { expect, test } from 'bun:test'
import { insightsModelRuntime } from './insightsModel.js'

test('composes the insights model port outside the command', async () => {
  expect(insightsModelRuntime.run).toBeFunction()
  const [bootstrapSource, commandSource, clientSource] = await Promise.all([
    Bun.file(new URL('./insightsModel.ts', import.meta.url)).text(),
    Bun.file(new URL('../commands/insights.ts', import.meta.url)).text(),
    Bun.file(new URL('../infrastructure/insights/insightsModelClient.ts', import.meta.url)).text(),
  ])
  expect(bootstrapSource).toContain('insightsModelClient')
  expect(commandSource).toContain('insightsModelRuntime.run(')
  expect(commandSource).not.toContain('queryWithModel')
  expect(commandSource).not.toContain('asSystemPrompt')
  expect(clientSource).toContain("from '../../services/api/claude.js'")
})
