import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { join } from 'path'
import { getCwd } from '../../utils/cwd.js'
import { NotebookEditTool } from './NotebookEditTool.js'
import {
  getToolUseSummary as compatibilitySummary,
  renderToolResultMessage as compatibilityResultRenderer,
  renderToolUseErrorMessage as compatibilityErrorRenderer,
  renderToolUseMessage as compatibilityUseRenderer,
  renderToolUseRejectedMessage as compatibilityRejectedRenderer,
} from './UI.js'
import {
  getToolUseSummary,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseRejectedMessage,
} from './presentationRuntime.js'

test('NotebookEdit runtime preserves facade and production renderer identities', () => {
  expect(compatibilitySummary).toBe(getToolUseSummary)
  expect(compatibilityResultRenderer).toBe(renderToolResultMessage)
  expect(compatibilityErrorRenderer).toBe(renderToolUseErrorMessage)
  expect(compatibilityUseRenderer).toBe(renderToolUseMessage)
  expect(compatibilityRejectedRenderer).toBe(renderToolUseRejectedMessage)

  expect(NotebookEditTool.getToolUseSummary).toBe(getToolUseSummary)
  expect(NotebookEditTool.renderToolResultMessage).toBe(renderToolResultMessage)
  expect(NotebookEditTool.renderToolUseErrorMessage).toBe(renderToolUseErrorMessage)
  expect(NotebookEditTool.renderToolUseMessage).toBe(renderToolUseMessage)
  expect(NotebookEditTool.renderToolUseRejectedMessage).toBe(
    renderToolUseRejectedMessage,
  )

  const toolSource = readFileSync(
    new URL('./NotebookEditTool.ts', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(toolSource).not.toContain("from './UI.js'")
})

test('NotebookEdit runtime keeps the composed display path contract', () => {
  const notebookPath = join(getCwd(), 'runtime-notebook.ipynb')
  expect(getToolUseSummary({ notebook_path: notebookPath })).toBe(
    'runtime-notebook.ipynb',
  )
})
