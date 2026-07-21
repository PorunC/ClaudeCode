import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { GlobTool } from '../GlobTool/GlobTool.js'
import { GrepTool } from './GrepTool.js'
import {
  getToolUseSummary as compatibilitySummary,
  renderToolResultMessage as compatibilityResultRenderer,
  renderToolUseErrorMessage as compatibilityErrorRenderer,
  renderToolUseMessage as compatibilityUseRenderer,
} from './UI.js'
import {
  getToolUseSummary,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
} from './presentationRuntime.js'

test('Grep presentation runtime preserves UI, GrepTool, and GlobTool composition', () => {
  expect(compatibilitySummary).toBe(getToolUseSummary)
  expect(compatibilityResultRenderer).toBe(renderToolResultMessage)
  expect(compatibilityErrorRenderer).toBe(renderToolUseErrorMessage)
  expect(compatibilityUseRenderer).toBe(renderToolUseMessage)
  expect(GrepTool.getToolUseSummary).toBe(getToolUseSummary)
  expect(GrepTool.renderToolResultMessage).toBe(renderToolResultMessage)
  expect(GrepTool.renderToolUseErrorMessage).toBe(renderToolUseErrorMessage)
  expect(GrepTool.renderToolUseMessage).toBe(renderToolUseMessage)
  expect(GlobTool.renderToolResultMessage).toBe(renderToolResultMessage)

  const toolSource = readFileSync(
    new URL('./GrepTool.ts', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(toolSource).not.toContain("from './UI.js'")

  const globUiSource = readFileSync(
    new URL('../GlobTool/UI.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(globUiSource).not.toContain('GrepTool/GrepTool.js')
})
