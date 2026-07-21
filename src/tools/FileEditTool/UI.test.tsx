import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { mkdtemp, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { getCwd } from '../../utils/cwd.js'
import { getPlansDirectory } from '../../utils/plans.js'
import { FileEditTool } from './FileEditTool.js'
import {
  getToolUseSummary as compatibilitySummary,
  renderToolResultMessage as compatibilityResultRenderer,
  renderToolUseErrorMessage as compatibilityErrorRenderer,
  renderToolUseMessage as compatibilityUseRenderer,
  renderToolUseRejectedMessage as compatibilityRejectedRenderer,
  userFacingName as compatibilityUserFacingName,
} from './UI.js'
import {
  getToolUseSummary,
  loadRejectionDiff,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseRejectedMessage,
  userFacingName,
} from './presentationRuntime.js'

test('FileEdit runtime preserves facade and production renderer identities', () => {
  expect(compatibilitySummary).toBe(getToolUseSummary)
  expect(compatibilityResultRenderer).toBe(renderToolResultMessage)
  expect(compatibilityErrorRenderer).toBe(renderToolUseErrorMessage)
  expect(compatibilityUseRenderer).toBe(renderToolUseMessage)
  expect(compatibilityRejectedRenderer).toBe(renderToolUseRejectedMessage)
  expect(compatibilityUserFacingName).toBe(userFacingName)

  expect(FileEditTool.getToolUseSummary).toBe(getToolUseSummary)
  expect(FileEditTool.renderToolResultMessage).toBe(renderToolResultMessage)
  expect(FileEditTool.renderToolUseErrorMessage).toBe(renderToolUseErrorMessage)
  expect(FileEditTool.renderToolUseMessage).toBe(renderToolUseMessage)
  expect(FileEditTool.renderToolUseRejectedMessage).toBe(
    renderToolUseRejectedMessage,
  )
  expect(FileEditTool.userFacingName).toBe(userFacingName)

  const toolSource = readFileSync(
    new URL('./FileEditTool.ts', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(toolSource).not.toContain("from './UI.js'")

  const bashSource = readFileSync(
    new URL('../BashTool/BashTool.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(bashSource).not.toContain("from '../FileEditTool/UI.js'")
})

test('FileEdit runtime composes established display and plan paths', () => {
  const planPath = `${getPlansDirectory()}/plan.md`
  expect(userFacingName({ file_path: planPath })).toBe('Updated plan')
  expect(renderToolUseMessage({ file_path: planPath }, { verbose: false })).toBe(
    '',
  )

  const filePath = join(getCwd(), 'runtime-edit.txt')
  expect(getToolUseSummary({ file_path: filePath })).toBe('runtime-edit.txt')
})

test('FileEdit rejection adapter preserves bounded context and fallback diffs', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'file-edit-presentation-'))
  try {
    const missingPath = join(directory, 'missing.txt')
    const missing = await loadRejectionDiff(
      missingPath,
      'old value',
      'new value',
      false,
    )
    expect(missing.firstLine).toBeNull()
    expect(missing.fileContent).toBeUndefined()
    expect(missing.patch.flatMap(hunk => hunk.lines).join('\n')).toContain(
      '-old value',
    )
    expect(missing.patch.flatMap(hunk => hunk.lines).join('\n')).toContain(
      '+new value',
    )

    const filePath = join(directory, 'existing.txt')
    const fileContent = 'header\nalpha\nold value\nomega\nfooter\n'
    await writeFile(filePath, fileContent, 'utf8')
    const existing = await loadRejectionDiff(
      filePath,
      'old value',
      'new value',
      false,
    )
    expect(existing.fileContent).toBe(fileContent)
    expect(existing.firstLine).toBe('header')
    expect(existing.patch.flatMap(hunk => hunk.lines).join('\n')).toContain(
      '-old value',
    )
    expect(existing.patch.flatMap(hunk => hunk.lines).join('\n')).toContain(
      '+new value',
    )
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
