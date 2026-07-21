import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import { getPlansDirectory } from '../../utils/plans.js'
import { getTaskOutputDir } from '../../utils/task/diskOutput.js'
import { FileReadTool } from './FileReadTool.js'
import {
  getToolUseSummary as compatibilitySummary,
  renderToolResultMessage as compatibilityResultRenderer,
  renderToolUseErrorMessage as compatibilityErrorRenderer,
  renderToolUseMessage as compatibilityUseRenderer,
  renderToolUseTag as compatibilityUseTag,
  userFacingName as compatibilityUserFacingName,
} from './UI.js'
import {
  getToolUseSummary,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseTag,
  userFacingName,
} from './presentationRuntime.js'

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (isValidElement<Record<string, unknown>>(node)) {
    return collectText(node.props.children)
  }
  return ''
}

test('FileRead runtime preserves facade and production renderer identities', () => {
  expect(compatibilitySummary).toBe(getToolUseSummary)
  expect(compatibilityResultRenderer).toBe(renderToolResultMessage)
  expect(compatibilityErrorRenderer).toBe(renderToolUseErrorMessage)
  expect(compatibilityUseRenderer).toBe(renderToolUseMessage)
  expect(compatibilityUseTag).toBe(renderToolUseTag)
  expect(compatibilityUserFacingName).toBe(userFacingName)

  expect(FileReadTool.getToolUseSummary).toBe(getToolUseSummary)
  expect(FileReadTool.renderToolResultMessage).toBe(renderToolResultMessage)
  expect(FileReadTool.renderToolUseErrorMessage).toBe(renderToolUseErrorMessage)
  expect(FileReadTool.renderToolUseMessage).toBe(renderToolUseMessage)
  expect(FileReadTool.renderToolUseTag).toBe(renderToolUseTag)
  expect(FileReadTool.userFacingName).toBe(userFacingName)

  const toolSource = readFileSync(
    new URL('./FileReadTool.ts', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(toolSource).not.toContain("from './UI.js'")
})

test('FileRead runtime keeps the restored task-output path contract', () => {
  const outputDir = getTaskOutputDir()
  const validPath = `${outputDir}/task_1-abc.output`
  expect(getToolUseSummary({ file_path: validPath })).toBe('task_1-abc')
  expect(renderToolUseMessage({ file_path: validPath }, { verbose: false })).toBe('')
  expect(collectText(renderToolUseTag({ file_path: validPath }))).toBe(
    ' task_1-abc',
  )
  expect(userFacingName({ file_path: validPath })).toBe('Read agent output')

  for (const invalidPath of [
    `${outputDir}/.output`,
    `${outputDir}/${'x'.repeat(21)}.output`,
    `${outputDir}/invalid.id.output`,
    `${outputDir}/nested/task.output`,
    `${outputDir}/task.txt`,
  ]) {
    expect(renderToolUseMessage({ file_path: invalidPath }, { verbose: false })).not.toBe(
      '',
    )
    expect(userFacingName({ file_path: invalidPath })).toBe('Read')
  }
})

test('FileRead runtime resolves plan names before other labels', () => {
  const planPath = `${getPlansDirectory()}/plan.md`
  expect(userFacingName({ file_path: planPath })).toBe('Reading Plan')
})
