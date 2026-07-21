import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'
import { FileEditToolUseRejectedMessage } from '../../components/FileEditToolUseRejectedMessage.js'
import { FileEditToolUpdatedMessage } from '../../components/FileEditToolUpdatedMessage.js'
import {
  getToolUseSummary,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseRejectedMessage,
  userFacingName,
  type FileEditPresentationDependencies,
} from './FileEditToolResult.js'

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (isValidElement<Record<string, unknown>>(node)) {
    return collectText(node.props.children)
  }
  return ''
}

function elementProps(node: unknown): Record<string, unknown> {
  if (!isValidElement<Record<string, unknown>>(node)) {
    throw new Error('expected a React element')
  }
  return node.props
}

const dependencies: FileEditPresentationDependencies = {
  getDisplayPath: path => `shown:${path}`,
  isPlanFile: path => path.startsWith('/plans/'),
  fileNotFoundCwdNote: 'cwd-marker',
  loadRejectionDiff: async () => ({
    patch: [],
    firstLine: null,
    fileContent: undefined,
  }),
}

test('FileEdit presentation preserves labels, summaries, and path rendering', () => {
  expect(userFacingName(undefined, dependencies)).toBe('Update')
  expect(userFacingName({ file_path: '/plans/plan.md' }, dependencies)).toBe(
    'Updated plan',
  )
  expect(userFacingName({ edits: [{}] }, dependencies)).toBe('Update')
  expect(
    userFacingName({ file_path: '/workspace/file.txt', old_string: '' }, dependencies),
  ).toBe('Create')
  expect(userFacingName({ file_path: '/workspace/file.txt' }, dependencies)).toBe(
    'Update',
  )
  expect(getToolUseSummary(undefined, dependencies)).toBeNull()
  expect(
    getToolUseSummary({ file_path: '/workspace/file.txt' }, dependencies),
  ).toBe('shown:/workspace/file.txt')
  expect(renderToolUseMessage({}, { verbose: false }, dependencies)).toBeNull()
  expect(
    renderToolUseMessage(
      { file_path: '/plans/plan.md' },
      { verbose: false },
      dependencies,
    ),
  ).toBe('')
  expect(
    collectText(
      renderToolUseMessage(
        { file_path: '/workspace/file.txt' },
        { verbose: false },
        dependencies,
      ),
    ),
  ).toBe('shown:/workspace/file.txt')
  expect(
    collectText(
      renderToolUseMessage(
        { file_path: '/workspace/file.txt' },
        { verbose: true },
        dependencies,
      ),
    ),
  ).toBe('/workspace/file.txt')
})

test('FileEdit presentation preserves diff result and rejection branches', () => {
  const result = renderToolResultMessage(
    {
      filePath: '/plans/plan.md',
      structuredPatch: [],
      originalFile: 'first line\nsecond line',
    },
    [],
    { verbose: false },
    dependencies,
  )
  expect(isValidElement(result)).toBeTrue()
  if (!isValidElement(result)) throw new Error('expected update renderer')
  expect(result.type).toBe(FileEditToolUpdatedMessage)
  expect(elementProps(result)).toMatchObject({
    filePath: '/plans/plan.md',
    firstLine: 'first line',
    fileContent: 'first line\nsecond line',
    previewHint: '/plan to preview',
  })

  const hashline = renderToolUseRejectedMessage(
    { file_path: '/workspace/file.txt', edits: [{}] },
    { verbose: false },
    dependencies,
  )
  expect(isValidElement(hashline)).toBeTrue()
  if (!isValidElement(hashline)) throw new Error('expected rejection renderer')
  expect(hashline.type).toBe(FileEditToolUseRejectedMessage)
  expect(elementProps(hashline)).toMatchObject({ operation: 'update' })

  const create = renderToolUseRejectedMessage(
    {
      file_path: '/workspace/file.txt',
      old_string: '',
      new_string: 'first line\nsecond line',
    },
    { verbose: false },
    dependencies,
  )
  expect(isValidElement(create)).toBeTrue()
  if (!isValidElement(create)) throw new Error('expected create rejection')
  expect(create.type).toBe(FileEditToolUseRejectedMessage)
  expect(elementProps(create)).toMatchObject({
    operation: 'write',
    content: 'first line\nsecond line',
    firstLine: 'first line',
  })

  let loadCalls = 0
  const updateDependencies: FileEditPresentationDependencies = {
    ...dependencies,
    loadRejectionDiff: async () => {
      loadCalls++
      return { patch: [], firstLine: null, fileContent: undefined }
    },
  }
  const update = renderToolUseRejectedMessage(
    {
      file_path: '/workspace/file.txt',
      old_string: 'old',
      new_string: 'new',
    },
    { style: 'condensed', verbose: false },
    updateDependencies,
  )
  expect(isValidElement(update)).toBeTrue()
  expect(loadCalls).toBe(0)
  expect(elementProps(update)).toMatchObject({
    filePath: '/workspace/file.txt',
    oldString: 'old',
    newString: 'new',
    dependencies: updateDependencies,
  })
})

test('FileEdit presentation preserves compact errors and fallback behavior', () => {
  const options = { verbose: false }
  expect(
    collectText(
      renderToolUseErrorMessage(
        '<tool_use_error>File has not been read yet</tool_use_error>',
        options,
        dependencies,
      ),
    ),
  ).toBe('File must be read first')
  expect(
    collectText(
      renderToolUseErrorMessage(
        '<tool_use_error>missing cwd-marker</tool_use_error>',
        options,
        dependencies,
      ),
    ),
  ).toBe('File not found')
  expect(
    collectText(
      renderToolUseErrorMessage(
        '<tool_use_error>permission denied</tool_use_error>',
        options,
        dependencies,
      ),
    ),
  ).toBe('Error editing file')
  const verbose = renderToolUseErrorMessage(
    '<tool_use_error>permission denied</tool_use_error>',
    { verbose: true },
    dependencies,
  )
  expect(isValidElement(verbose)).toBeTrue()
  if (!isValidElement(verbose)) throw new Error('expected fallback renderer')
  expect(verbose.type).toBe(FallbackToolUseErrorMessage)
})

test('FileEdit Presentation has no direct filesystem, Tool, SDK, or runtime imports', () => {
  const source = readFileSync(
    new URL('./FileEditToolResult.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain("from './FileEditTool.js'")
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain("from '../../utils/cwd.js'")
  expect(source).not.toContain("from '../../utils/diff.js'")
  expect(source).not.toContain("from '../../utils/file.js'")
  expect(source).not.toContain("from '../../utils/log.js'")
  expect(source).not.toContain("from '../../utils/plans.js'")
  expect(source).not.toContain("from '../../utils/readEditContext.js'")
  expect(source).not.toContain('@anthropic-ai/sdk')
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
