import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'
import {
  getToolUseSummary,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseTag,
  userFacingName,
  type FileReadPresentationDependencies,
} from './FileReadToolResult.js'

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (isValidElement<Record<string, unknown>>(node)) {
    return collectText(node.props.children)
  }
  return ''
}

const agentPath = '/tmp/tasks/task-123.output'
const dependencies: FileReadPresentationDependencies = {
  getDisplayPath: path => `shown:${path}`,
  getAgentOutputTaskId: path => (path === agentPath ? 'task-123' : null),
  isPlanFile: path => path.startsWith('/plans/'),
  fileNotFoundCwdNote: 'cwd-marker',
}

test('FileRead presentation preserves path, page, and range formatting', () => {
  expect(renderToolUseMessage({}, { verbose: false }, dependencies)).toBeNull()
  expect(
    renderToolUseMessage(
      { file_path: '/workspace/readme.md' },
      { verbose: false },
      dependencies,
    ),
  ).toBeDefined()
  expect(
    collectText(
      renderToolUseMessage(
        { file_path: '/workspace/readme.md' },
        { verbose: false },
        dependencies,
      ),
    ),
  ).toBe('shown:/workspace/readme.md')
  expect(
    collectText(
      renderToolUseMessage(
        { file_path: '/workspace/readme.md', offset: 4, limit: 3 },
        { verbose: true },
        dependencies,
      ),
    ),
  ).toBe('/workspace/readme.md · lines 4-6')
  expect(
    collectText(
      renderToolUseMessage(
        { file_path: '/workspace/readme.md', offset: 4 },
        { verbose: true },
        dependencies,
      ),
    ),
  ).toBe('/workspace/readme.md · from line 4')
  expect(
    collectText(
      renderToolUseMessage(
        { file_path: '/workspace/book.pdf', pages: '1-3' },
        { verbose: false },
        dependencies,
      ),
    ),
  ).toBe('shown:/workspace/book.pdf · pages 1-3')
  expect(
    collectText(
      renderToolUseMessage(
        { file_path: '/workspace/readme.md', offset: 4, limit: 3 },
        { verbose: false },
        dependencies,
      ),
    ),
  ).toBe('shown:/workspace/readme.md')
})

test('FileRead presentation preserves agent tags and user-facing name precedence', () => {
  expect(
    renderToolUseMessage(
      { file_path: agentPath },
      { verbose: false },
      dependencies,
    ),
  ).toBe('')
  expect(
    collectText(renderToolUseTag({ file_path: agentPath }, dependencies)),
  ).toBe(' task-123')
  expect(renderToolUseTag({ file_path: '/workspace/readme.md' }, dependencies)).toBeNull()
  expect(userFacingName({ file_path: '/plans/task-123.output' }, dependencies)).toBe(
    'Reading Plan',
  )
  expect(userFacingName({ file_path: agentPath }, dependencies)).toBe(
    'Read agent output',
  )
  expect(userFacingName({ file_path: '/workspace/readme.md' }, dependencies)).toBe(
    'Read',
  )
})

test('FileRead presentation summarizes every result shape without content leakage', () => {
  expect(
    collectText(renderToolResultMessage({ type: 'image', file: { originalSize: 1024 } })),
  ).toBe('Read image (1KB)')
  expect(
    collectText(renderToolResultMessage({ type: 'notebook', file: { cells: [] } })),
  ).toBe('No cells found in notebook')
  expect(
    collectText(renderToolResultMessage({ type: 'notebook', file: { cells: [{}] } })),
  ).toBe('Read 1 cells')
  expect(
    collectText(renderToolResultMessage({ type: 'pdf', file: { originalSize: 2048 } })),
  ).toBe('Read PDF (2KB)')
  expect(
    collectText(
      renderToolResultMessage({
        type: 'parts',
        file: { count: 1, originalSize: 1024 },
      }),
    ),
  ).toBe('Read 1 page (1KB)')
  expect(
    collectText(
      renderToolResultMessage({
        type: 'parts',
        file: { count: 2, originalSize: 2048 },
      }),
    ),
  ).toBe('Read 2 pages (2KB)')
  expect(
    collectText(renderToolResultMessage({ type: 'text', file: { numLines: 1 } })),
  ).toBe('Read 1 line')
  expect(
    collectText(renderToolResultMessage({ type: 'text', file: { numLines: 2 } })),
  ).toBe('Read 2 lines')
  expect(
    collectText(renderToolResultMessage({ type: 'file_unchanged', file: {} })),
  ).toBe('Unchanged since last read')
})

test('FileRead presentation preserves compact error selection and fallback behavior', () => {
  expect(
    collectText(
      renderToolUseErrorMessage(
        'ENOENT cwd-marker /workspace/missing.md',
        { verbose: false },
        dependencies,
      ),
    ),
  ).toBe('File not found')
  expect(
    collectText(
      renderToolUseErrorMessage(
        '<tool_use_error>permission denied</tool_use_error>',
        { verbose: false },
        dependencies,
      ),
    ),
  ).toBe('Error reading file')
  const verbose = renderToolUseErrorMessage(
    '<tool_use_error>permission denied</tool_use_error>',
    { verbose: true },
    dependencies,
  )
  expect(isValidElement(verbose)).toBeTrue()
  if (!isValidElement(verbose)) throw new Error('expected fallback renderer')
  expect(verbose.type).toBe(FallbackToolUseErrorMessage)
})

test('FileRead summary and pure Presentation boundaries remain stable', () => {
  expect(getToolUseSummary(undefined, dependencies)).toBeNull()
  expect(getToolUseSummary({ file_path: agentPath }, dependencies)).toBe('task-123')
  expect(
    getToolUseSummary({ file_path: '/workspace/readme.md' }, dependencies),
  ).toBe('shown:/workspace/readme.md')

  const source = readFileSync(
    new URL('./FileReadToolResult.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain("from './FileReadTool.js'")
  expect(source).not.toContain("from '../../utils/file.js'")
  expect(source).not.toContain("from '../../utils/plans.js'")
  expect(source).not.toContain("from '../../utils/task/")
  expect(source).not.toContain('@anthropic-ai/sdk')
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
