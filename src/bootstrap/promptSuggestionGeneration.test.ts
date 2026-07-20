import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  getPromptVariant,
  logSuggestionSuppressed,
  shouldFilterSuggestion,
} from './promptSuggestionGeneration.js'

test('prompt suggestion policy preserves legacy facade identities', async () => {
  const legacy = await import(
    '../services/PromptSuggestion/promptSuggestion.js'
  )

  expect(legacy.getPromptVariant).toBe(getPromptVariant)
  expect(legacy.shouldFilterSuggestion).toBe(shouldFilterSuggestion)
  expect(legacy.logSuggestionSuppressed).toBe(logSuggestionSuppressed)
})

test('prompt suggestion policy allows concise user actions', () => {
  expect(shouldFilterSuggestion('run the tests', 'user_intent')).toBe(false)
  expect(shouldFilterSuggestion('/help', 'stated_intent')).toBe(false)
})

test('speculation does not import the prompt suggestion facade', () => {
  const source = readFileSync(
    new URL(
      '../services/PromptSuggestion/speculation.ts',
      import.meta.url,
    ),
    'utf8',
  )

  expect(source).not.toContain("from './promptSuggestion.js'")
})

test('speculation consumes fork execution through injected dependencies', async () => {
  const source = await Bun.file(
    new URL('../services/PromptSuggestion/speculation.ts', import.meta.url),
  ).text()
  const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

  expect(
    imports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === '../../utils/forkedAgent.js',
    ),
  ).toBe(false)
  expect(source).toContain('generationDependencies.runForkedAgent')
  expect(source).toContain('generationDependencies.createCacheSafeParams')
})
