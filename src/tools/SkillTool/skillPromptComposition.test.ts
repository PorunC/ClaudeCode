import { expect, test } from 'bun:test'
import {
  getLimitedSkillToolCommands,
  getSkillInfo,
  getSkillToolInfo,
} from '../../bootstrap/skillCommandCatalog.js'
import {
  CHARS_PER_TOKEN,
  DEFAULT_CHAR_BUDGET,
  formatCommandsWithinBudget,
  getCharBudget,
  MAX_LISTING_DESC_CHARS,
  SKILL_BUDGET_CONTEXT_PERCENT,
} from '../../utils/skillListingFormatter.js'
import * as facade from './prompt.js'
import { clearPromptCache, getPrompt } from './skillPromptRuntime.js'

test('skill prompt facade preserves every owner identity', () => {
  expect(facade.getPrompt).toBe(getPrompt)
  expect(facade.clearPromptCache).toBe(clearPromptCache)
  expect(facade.getSkillToolInfo).toBe(getSkillToolInfo)
  expect(facade.getLimitedSkillToolCommands).toBe(
    getLimitedSkillToolCommands,
  )
  expect(facade.getSkillInfo).toBe(getSkillInfo)
  expect(facade.formatCommandsWithinBudget).toBe(
    formatCommandsWithinBudget,
  )
  expect(facade.getCharBudget).toBe(getCharBudget)
  expect(facade.SKILL_BUDGET_CONTEXT_PERCENT).toBe(
    SKILL_BUDGET_CONTEXT_PERCENT,
  )
  expect(facade.CHARS_PER_TOKEN).toBe(CHARS_PER_TOKEN)
  expect(facade.DEFAULT_CHAR_BUDGET).toBe(DEFAULT_CHAR_BUDGET)
  expect(facade.MAX_LISTING_DESC_CHARS).toBe(MAX_LISTING_DESC_CHARS)
})

test('skill prompt consumers import their owning modules', async () => {
  const [facadeSource, runtimeSource, catalogSource, ...consumerSources] =
    await Promise.all([
      Bun.file(new URL('./prompt.ts', import.meta.url)).text(),
      Bun.file(new URL('./skillPromptRuntime.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../../bootstrap/skillCommandCatalog.ts', import.meta.url),
      ).text(),
      ...[
        './SkillTool.ts',
        '../../bootstrap/pluginCaches.ts',
        '../../commands/clear/caches.ts',
        '../../utils/analyzeContext.ts',
        '../../utils/telemetry/skillLoadedEvent.ts',
      ].map(path => Bun.file(new URL(path, import.meta.url)).text()),
    ])

  expect(facadeSource).toContain("from './skillPromptRuntime.js'")
  expect(facadeSource).toContain(
    "from '../../bootstrap/skillCommandCatalog.js'",
  )
  expect(facadeSource).toContain(
    "from '../../utils/skillListingFormatter.js'",
  )
  expect(runtimeSource).not.toContain('commands.js')
  expect(catalogSource).toContain("from '../commands.js'")
  for (const source of consumerSources) {
    expect(source).not.toContain('SkillTool/prompt.js')
    expect(source).not.toContain("from './prompt.js'")
  }
})
