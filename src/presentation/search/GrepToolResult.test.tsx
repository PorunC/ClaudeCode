import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'
import { TOOL_SUMMARY_MAX_LENGTH } from '../../constants/toolLimits.js'
import {
  getToolUseSummary,
  renderGrepToolResultMessage,
  renderGrepToolUseErrorMessage,
  renderGrepToolUseMessage,
} from './GrepToolResult.js'

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node)
  }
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

const dependencies = {
  getDisplayPath: (path: string) => `shown:${path}`,
  fileNotFoundCwdNote: 'cwd-marker',
}

test('Grep presentation formats use messages through the injected path formatter', () => {
  expect(
    renderGrepToolUseMessage({}, { verbose: false }, dependencies),
  ).toBeNull()
  expect(
    renderGrepToolUseMessage(
      { pattern: 'needle' },
      { verbose: false },
      dependencies,
    ),
  ).toBe('pattern: "needle"')
  expect(
    renderGrepToolUseMessage(
      { pattern: 'needle', path: '/workspace/src' },
      { verbose: false },
      dependencies,
    ),
  ).toBe('pattern: "needle", path: "shown:/workspace/src"')
  expect(
    renderGrepToolUseMessage(
      { pattern: 'needle', path: '/workspace/src' },
      { verbose: true },
      dependencies,
    ),
  ).toBe('pattern: "needle", path: "/workspace/src"')
})

test('Grep presentation preserves compact and fallback error behavior', () => {
  const missing = renderGrepToolUseErrorMessage(
    '<tool_use_error>missing cwd-marker /workspace</tool_use_error>',
    { verbose: false },
    dependencies,
  )
  expect(collectText(missing)).toBe('File not found')

  const generic = renderGrepToolUseErrorMessage(
    '<tool_use_error>permission denied</tool_use_error>',
    { verbose: false },
    dependencies,
  )
  expect(collectText(generic)).toBe('Error searching files')

  const verbose = renderGrepToolUseErrorMessage(
    '<tool_use_error>permission denied</tool_use_error>',
    { verbose: true },
    dependencies,
  )
  expect(isValidElement(verbose)).toBeTrue()
  if (!isValidElement(verbose)) throw new Error('expected fallback renderer')
  expect(verbose.type).toBe(FallbackToolUseErrorMessage)
})

test('Grep presentation maps every output mode to the established summary', () => {
  expect(
    elementProps(
      renderGrepToolResultMessage(
        {
          mode: 'content',
          numFiles: 2,
          filenames: ['a.ts', 'b.ts'],
          numLines: 3,
          content: 'matches',
        },
        [],
        { verbose: false },
      ),
    ),
  ).toMatchObject({
    count: 3,
    countLabel: 'lines',
    content: 'matches',
    verbose: false,
  })

  expect(
    elementProps(
      renderGrepToolResultMessage(
        {
          mode: 'count',
          numFiles: 2,
          filenames: ['a.ts', 'b.ts'],
          numMatches: 5,
          content: 'a.ts:3\nb.ts:2',
        },
        [],
        { verbose: true },
      ),
    ),
  ).toMatchObject({
    count: 5,
    countLabel: 'matches',
    secondaryCount: 2,
    secondaryLabel: 'files',
    content: 'a.ts:3\nb.ts:2',
    verbose: true,
  })

  expect(
    elementProps(
      renderGrepToolResultMessage(
        { numFiles: 2, filenames: ['a.ts', 'b.ts'] },
        [],
        { verbose: false },
      ),
    ),
  ).toMatchObject({
    count: 2,
    countLabel: 'files',
    content: 'a.ts\nb.ts',
    verbose: false,
  })
})

test('Grep summary and pure-module boundaries remain stable', () => {
  expect(getToolUseSummary(undefined)).toBeNull()
  expect(getToolUseSummary({ pattern: 'short' })).toBe('short')
  expect(
    getToolUseSummary({ pattern: 'x'.repeat(TOOL_SUMMARY_MAX_LENGTH + 5) }),
  ).toHaveLength(TOOL_SUMMARY_MAX_LENGTH)

  const source = readFileSync(
    new URL('./GrepToolResult.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain("from '../../types/message.js'")
  expect(source).not.toContain("from '../../utils/file.js'")
  expect(source).not.toContain('@anthropic-ai/sdk')
  expect(source).not.toContain('process.')
})
