import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'
import { FileEditToolUpdatedMessage } from '../../components/FileEditToolUpdatedMessage.js'
import {
  countLines,
  getToolUseSummary,
  isResultTruncated,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseRejectedMessage,
  userFacingName,
  type FileWritePresentationDependencies,
} from './FileWriteToolResult.js'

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

const dependencies: FileWritePresentationDependencies = {
  getDisplayPath: path => `shown:${path}`,
  getRelativePath: path => `relative:${path}`,
  isPlanFile: path => path.startsWith('/plans/'),
  loadRejectionDiff: async () => ({ type: 'create' }),
}

const createOutput = (filePath = '/workspace/new.txt') => ({
  type: 'create' as const,
  filePath,
  content: 'one\ntwo',
  structuredPatch: [],
  originalFile: null,
})

test('FileWrite presentation keeps line counting and truncation boundaries', () => {
  expect(countLines('')).toBe(1)
  expect(countLines('one\ntwo')).toBe(2)
  expect(countLines('one\ntwo\n')).toBe(2)
  expect(
    isResultTruncated({ ...createOutput(), content: '1\n2\n3\n4\n5\n6\n7\n8\n9\n10' }),
  ).toBeFalse()
  expect(
    isResultTruncated({
      ...createOutput(),
      content: '1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11',
    }),
  ).toBeTrue()
  expect(
    isResultTruncated({
      ...createOutput(),
      type: 'update',
      content: '1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11',
    }),
  ).toBeFalse()
})

test('FileWrite presentation injects paths and preserves plan and summary behavior', () => {
  expect(userFacingName(undefined, dependencies)).toBe('Write')
  expect(userFacingName({ file_path: '/plans/plan.md' }, dependencies)).toBe(
    'Updated plan',
  )
  expect(userFacingName({ file_path: '/workspace/file.txt' }, dependencies)).toBe(
    'Write',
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

test('FileWrite presentation preserves create, update, and condensed result branches', () => {
  expect(
    collectText(
      renderToolResultMessage(
        createOutput('/plans/plan.md'),
        [],
        { verbose: false },
        dependencies,
      ),
    ),
  ).toBe('/plan to preview')
  expect(
    collectText(
      renderToolResultMessage(
        createOutput(),
        [],
        { style: 'condensed', verbose: false },
        dependencies,
      ),
    ),
  ).toBe('Wrote 2 lines to relative:/workspace/new.txt')

  const created = renderToolResultMessage(
    createOutput(),
    [],
    { verbose: true },
    dependencies,
  )
  expect(elementProps(created)).toMatchObject({
    filePath: '/workspace/new.txt',
    content: 'one\ntwo',
    verbose: true,
  })

  const updated = renderToolResultMessage(
    {
      type: 'update',
      filePath: '/plans/plan.md',
      content: 'new first line\nnew second line',
      structuredPatch: [],
      originalFile: 'old content',
    },
    [],
    { verbose: false },
    dependencies,
  )
  expect(isValidElement(updated)).toBeTrue()
  if (!isValidElement(updated)) throw new Error('expected update renderer')
  expect(updated.type).toBe(FileEditToolUpdatedMessage)
  expect(elementProps(updated)).toMatchObject({
    filePath: '/plans/plan.md',
    firstLine: 'new first line',
    fileContent: 'old content',
    previewHint: '/plan to preview',
  })
})

test('FileWrite presentation injects rejection diff loading and keeps compact errors', () => {
  let loadCalls = 0
  const rejectionDependencies: FileWritePresentationDependencies = {
    ...dependencies,
    loadRejectionDiff: async () => {
      loadCalls++
      return { type: 'create' }
    },
  }
  const rejected = renderToolUseRejectedMessage(
    { file_path: '/workspace/new.txt', content: 'content' },
    { verbose: false },
    rejectionDependencies,
  )
  expect(isValidElement(rejected)).toBeTrue()
  expect(loadCalls).toBe(0)
  expect(elementProps(rejected)).toMatchObject({
    filePath: '/workspace/new.txt',
    content: 'content',
    dependencies: rejectionDependencies,
  })

  expect(
    collectText(
      renderToolUseErrorMessage(
        '<tool_use_error>permission denied</tool_use_error>',
        { verbose: false },
      ),
    ),
  ).toBe('Error writing file')
  const verbose = renderToolUseErrorMessage(
    '<tool_use_error>permission denied</tool_use_error>',
    { verbose: true },
  )
  expect(isValidElement(verbose)).toBeTrue()
  if (!isValidElement(verbose)) throw new Error('expected fallback renderer')
  expect(verbose.type).toBe(FallbackToolUseErrorMessage)
})

test('FileWrite Presentation has no direct filesystem, Tool, SDK, or runtime imports', () => {
  const source = readFileSync(
    new URL('./FileWriteToolResult.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain("from './FileWriteTool.js'")
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain("from '../../utils/file.js'")
  expect(source).not.toContain("from '../../utils/cwd.js'")
  expect(source).not.toContain("from '../../utils/diff.js'")
  expect(source).not.toContain("from '../../utils/readEditContext.js'")
  expect(source).not.toContain('@anthropic-ai/sdk')
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
