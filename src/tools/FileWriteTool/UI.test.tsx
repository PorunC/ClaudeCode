import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import { getCwd } from '../../utils/cwd.js'
import { getPlansDirectory } from '../../utils/plans.js'
import { FileWriteTool } from './FileWriteTool.js'
import {
  countLines as compatibilityCountLines,
  getToolUseSummary as compatibilitySummary,
  isResultTruncated as compatibilityResultTruncated,
  renderToolResultMessage as compatibilityResultRenderer,
  renderToolUseErrorMessage as compatibilityErrorRenderer,
  renderToolUseMessage as compatibilityUseRenderer,
  renderToolUseRejectedMessage as compatibilityRejectedRenderer,
  userFacingName as compatibilityUserFacingName,
} from './UI.js'
import {
  countLines,
  getToolUseSummary,
  isResultTruncated,
  loadRejectionDiff,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseRejectedMessage,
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

test('FileWrite runtime preserves facade and production renderer identities', () => {
  expect(compatibilityCountLines).toBe(countLines)
  expect(compatibilitySummary).toBe(getToolUseSummary)
  expect(compatibilityResultTruncated).toBe(isResultTruncated)
  expect(compatibilityResultRenderer).toBe(renderToolResultMessage)
  expect(compatibilityErrorRenderer).toBe(renderToolUseErrorMessage)
  expect(compatibilityUseRenderer).toBe(renderToolUseMessage)
  expect(compatibilityRejectedRenderer).toBe(renderToolUseRejectedMessage)
  expect(compatibilityUserFacingName).toBe(userFacingName)

  expect(FileWriteTool.getToolUseSummary).toBe(getToolUseSummary)
  expect(FileWriteTool.isResultTruncated).toBe(isResultTruncated)
  expect(FileWriteTool.renderToolResultMessage).toBe(renderToolResultMessage)
  expect(FileWriteTool.renderToolUseErrorMessage).toBe(renderToolUseErrorMessage)
  expect(FileWriteTool.renderToolUseMessage).toBe(renderToolUseMessage)
  expect(FileWriteTool.renderToolUseRejectedMessage).toBe(
    renderToolUseRejectedMessage,
  )
  expect(FileWriteTool.userFacingName).toBe(userFacingName)

  const toolSource = readFileSync(
    new URL('./FileWriteTool.ts', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(toolSource).not.toContain("from './UI.js'")
})

test('FileWrite runtime composes established cwd and plan path behavior', () => {
  const planPath = `${getPlansDirectory()}/plan.md`
  expect(userFacingName({ file_path: planPath })).toBe('Updated plan')
  expect(renderToolUseMessage({ file_path: planPath }, { verbose: false })).toBe(
    '',
  )

  const filePath = join(getCwd(), 'runtime-output.txt')
  expect(
    collectText(
      renderToolResultMessage(
        {
          type: 'create',
          filePath,
          content: 'one\ntwo',
          structuredPatch: [],
          originalFile: null,
        },
        [],
        { style: 'condensed', verbose: false },
      ),
    ),
  ).toBe('Wrote 2 lines to runtime-output.txt')
})

test('FileWrite rejection adapter distinguishes missing and existing files', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'file-write-presentation-'))
  try {
    const filePath = join(directory, 'existing.txt')
    expect(await loadRejectionDiff(filePath, 'new content')).toEqual({
      type: 'create',
    })

    await writeFile(filePath, 'old content', 'utf8')
    const result = await loadRejectionDiff(filePath, 'new content')
    expect(result.type).toBe('update')
    if (result.type !== 'update') throw new Error('expected update diff')
    expect(result.oldContent).toBe('old content')
    expect(result.patch.length).toBeGreaterThan(0)
    expect(result.patch.flatMap(hunk => hunk.lines).join('\n')).toContain(
      '-old content',
    )
    expect(result.patch.flatMap(hunk => hunk.lines).join('\n')).toContain(
      '+new content',
    )
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
