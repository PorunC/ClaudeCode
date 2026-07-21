import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import type React from 'react'
import { KeyboardShortcutHint } from '../../components/design-system/KeyboardShortcutHint.js'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'
import { OutputLine } from '../../components/shell/OutputLine.js'
import { ShellProgressMessage } from '../../components/shell/ShellProgressMessage.js'
import { ShellTimeDisplay } from '../../components/shell/ShellTimeDisplay.js'
import {
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseProgressMessage,
  renderToolUseQueuedMessage,
  type PowerShellPresentationOutput,
} from './PowerShellToolResult.js'

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (isValidElement<Record<string, unknown>>(node)) {
    return collectText(node.props.children)
  }
  return ''
}

function findElementsByType(
  node: unknown,
  type: unknown,
): React.ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) {
    return node.flatMap(child => findElementsByType(child, type))
  }
  if (!isValidElement<Record<string, unknown>>(node)) return []
  const matches = node.type === type ? [node] : []
  return matches.concat(findElementsByType(node.props.children, type))
}

const emptyOutput: PowerShellPresentationOutput = {
  stdout: '',
  stderr: '',
  interrupted: false,
}

test('PowerShell presentation preserves use-message truncation', () => {
  expect(renderToolUseMessage({}, { verbose: false })).toBeNull()
  expect(
    renderToolUseMessage(
      { command: 'Get-ChildItem' },
      { verbose: false },
    ),
  ).toBe('Get-ChildItem')
  expect(
    collectText(
      renderToolUseMessage(
        { command: 'first\nsecond\nthird' },
        { verbose: false },
      ),
    ),
  ).toBe('first\nsecond…')

  const longCommand = 'x'.repeat(161)
  expect(
    collectText(
      renderToolUseMessage(
        { command: longCommand },
        { verbose: false },
      ),
    ),
  ).toBe(`${'x'.repeat(160)}…`)
  expect(
    renderToolUseMessage({ command: longCommand }, { verbose: true }),
  ).toBe(longCommand)
})

test('PowerShell presentation preserves running, progress, and queued output', () => {
  expect(
    collectText(renderToolUseProgressMessage([], { verbose: false })),
  ).toBe('Running…')
  expect(collectText(renderToolUseQueuedMessage())).toBe('Waiting…')

  const progress = renderToolUseProgressMessage(
    [
      {
        data: {
          fullOutput: 'all output',
          output: 'tail',
          elapsedTimeSeconds: 4,
          totalLines: 5,
          totalBytes: 21,
          timeoutMs: 6000,
          taskId: 'task-1',
        },
      },
    ],
    { verbose: true },
  )
  expect(isValidElement(progress)).toBeTrue()
  if (!isValidElement<Record<string, unknown>>(progress)) {
    throw new Error('expected progress element')
  }
  expect(progress.type).toBe(ShellProgressMessage)
  expect(progress.props).toMatchObject({
    fullOutput: 'all output',
    output: 'tail',
    elapsedTimeSeconds: 4,
    totalLines: 5,
    totalBytes: 21,
    timeoutMs: 6000,
    taskId: 'task-1',
    verbose: true,
  })
})

test('PowerShell presentation preserves stdout, stderr, and timeout output', () => {
  const result = renderToolResultMessage(
    {
      stdout: 'stdout',
      stderr: 'stderr',
      interrupted: false,
    },
    [{ data: { timeoutMs: 2500 } }],
    { verbose: true },
  )
  const outputLines = findElementsByType(result, OutputLine)
  expect(outputLines).toHaveLength(2)
  expect(outputLines[0]?.props).toMatchObject({
    content: 'stdout',
    verbose: true,
  })
  expect(outputLines[1]?.props).toMatchObject({
    content: 'stderr',
    verbose: true,
    isError: true,
  })
  expect(findElementsByType(result, ShellTimeDisplay)[0]?.props).toMatchObject({
    timeoutMs: 2500,
  })
})

test('PowerShell presentation preserves every empty-output state', () => {
  expect(
    collectText(renderToolResultMessage(emptyOutput, [], { verbose: false })),
  ).toBe('(No output)')
  expect(
    collectText(
      renderToolResultMessage(
        { ...emptyOutput, interrupted: true },
        [],
        { verbose: false },
      ),
    ),
  ).toBe('Interrupted')
  expect(
    collectText(
      renderToolResultMessage(
        { ...emptyOutput, returnCodeInterpretation: 'Accepted' },
        [],
        { verbose: false },
      ),
    ),
  ).toBe('Accepted')

  const background = renderToolResultMessage(
    { ...emptyOutput, interrupted: true, backgroundTaskId: 'task-2' },
    [],
    { verbose: false },
  )
  expect(collectText(background)).toBe('Running in the background ')
  expect(
    findElementsByType(background, KeyboardShortcutHint)[0]?.props,
  ).toMatchObject({ shortcut: '↓', action: 'manage', parens: true })
})

test('PowerShell presentation preserves image and fallback error output', () => {
  expect(
    collectText(
      renderToolResultMessage(
        { ...emptyOutput, isImage: true },
        [{ data: { timeoutMs: 1000 } }],
        { verbose: false },
      ),
    ),
  ).toBe('[Image data detected and sent to Claude]')

  const error = renderToolUseErrorMessage('failed', { verbose: false })
  expect(isValidElement(error)).toBeTrue()
  if (!isValidElement(error)) throw new Error('expected error element')
  expect(error.type).toBe(FallbackToolUseErrorMessage)
})

test('PowerShell Presentation has no Tool, SDK, schema, or runtime imports', () => {
  const source = readFileSync(
    new URL('./PowerShellToolResult.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain("from '../../tools/")
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain("from '../../utils/")
  expect(source).not.toContain('@anthropic-ai/sdk')
  expect(source).not.toContain("from 'zod/v4'")
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
