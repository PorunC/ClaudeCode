import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import type React from 'react'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'
import { HighlightedCode } from '../../components/HighlightedCode.js'
import { NotebookEditToolUseRejectedMessage } from '../../components/NotebookEditToolUseRejectedMessage.js'
import {
  getToolUseSummary,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseRejectedMessage,
  type NotebookEditPresentationDependencies,
} from './NotebookEditToolResult.js'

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

function findElementByType(
  node: unknown,
  type: unknown,
): React.ReactElement<Record<string, unknown>> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElementByType(child, type)
      if (found) return found
    }
    return null
  }
  if (!isValidElement<Record<string, unknown>>(node)) return null
  if (node.type === type) return node
  return findElementByType(node.props.children, type)
}

const dependencies: NotebookEditPresentationDependencies = {
  getDisplayPath: path => `shown:${path}`,
}

test('NotebookEdit presentation preserves summary and compact use messages', () => {
  expect(getToolUseSummary(undefined, dependencies)).toBeNull()
  expect(
    getToolUseSummary({ notebook_path: '/workspace/book.ipynb' }, dependencies),
  ).toBe('shown:/workspace/book.ipynb')
  expect(renderToolUseMessage({}, { verbose: false }, dependencies)).toBeNull()
  expect(
    renderToolUseMessage(
      { notebook_path: '/workspace/book.ipynb', cell_type: 'code' },
      { verbose: false },
      dependencies,
    ),
  ).toBeNull()
  expect(
    renderToolUseMessage(
      {
        notebook_path: '/workspace/book.ipynb',
        cell_id: 'cell-1',
        new_source: 'print(1)',
        cell_type: 'code',
      },
      { verbose: false },
      dependencies,
    ),
  ).toBeDefined()
  expect(
    collectText(
      renderToolUseMessage(
        {
          notebook_path: '/workspace/book.ipynb',
          cell_id: 'cell-1',
          new_source: 'print(1)',
          cell_type: 'code',
        },
        { verbose: false },
        dependencies,
      ),
    ),
  ).toBe('shown:/workspace/book.ipynb@cell-1')
})

test('NotebookEdit presentation preserves verbose details and defaults', () => {
  const newSource = 'abcdefghijklmnopqrstuvwxyz1234567890'
  expect(
    collectText(
      renderToolUseMessage(
        {
          notebook_path: '/workspace/book.ipynb',
          cell_id: 'cell-2',
          new_source: newSource,
          cell_type: 'markdown',
        },
        { verbose: true },
        dependencies,
      ),
    ),
  ).toBe(
    '/workspace/book.ipynb@cell-2, content: abcdefghijklmnopqrstuvwxyz1234…, cell_type: markdown, edit_mode: replace',
  )
})

test('NotebookEdit presentation preserves rejection and result rendering', () => {
  const rejected = renderToolUseRejectedMessage(
    {
      notebook_path: '/workspace/book.ipynb',
      cell_id: 'cell-3',
      new_source: 'print(3)',
      cell_type: 'code',
      edit_mode: 'insert',
    },
    { verbose: true },
  )
  expect(isValidElement(rejected)).toBeTrue()
  if (!isValidElement(rejected)) throw new Error('expected rejection renderer')
  expect(rejected.type).toBe(NotebookEditToolUseRejectedMessage)
  expect(elementProps(rejected)).toMatchObject({
    notebook_path: '/workspace/book.ipynb',
    cell_id: 'cell-3',
    new_source: 'print(3)',
    cell_type: 'code',
    edit_mode: 'insert',
    verbose: true,
  })

  expect(
    collectText(
      renderToolResultMessage({
        cell_id: 'cell-4',
        new_source: 'print(4)',
        error: 'edit failed',
      }),
    ),
  ).toBe('edit failed')

  const success = renderToolResultMessage({
    cell_id: 'cell-4',
    new_source: 'print(4)',
  })
  expect(collectText(success)).toBe('Updated cell cell-4:')
  const code = findElementByType(success, HighlightedCode)
  expect(code).not.toBeNull()
  expect(code?.props).toMatchObject({
    code: 'print(4)',
    filePath: 'notebook.py',
  })
})

test('NotebookEdit presentation preserves compact errors and fallback behavior', () => {
  expect(
    collectText(
      renderToolUseErrorMessage(
        '<tool_use_error>invalid cell</tool_use_error>',
        { verbose: false },
      ),
    ),
  ).toBe('Error editing notebook')
  const fallback = renderToolUseErrorMessage('plain error', { verbose: false })
  expect(isValidElement(fallback)).toBeTrue()
  if (!isValidElement(fallback)) throw new Error('expected fallback renderer')
  expect(fallback.type).toBe(FallbackToolUseErrorMessage)
})

test('NotebookEdit Presentation has no Tool, schema, SDK, or runtime imports', () => {
  const source = readFileSync(
    new URL('./NotebookEditToolResult.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain("from './NotebookEditTool.js'")
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain("from '../../types/message.js'")
  expect(source).not.toContain("from '../../utils/file.js'")
  expect(source).not.toContain('@anthropic-ai/sdk')
  expect(source).not.toContain("from 'zod/v4'")
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
