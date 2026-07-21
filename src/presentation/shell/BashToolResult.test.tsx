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
  BackgroundHintView,
  formatBackgroundHintShortcut,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseProgressMessage,
  renderToolUseQueuedMessage,
  type BashUsePresentationDependencies,
} from './BashToolResult.js'
import {
  BashToolResultMessage,
  type BashResultMessageDependencies,
} from './BashToolResultMessage.js'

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

const useDependencies: BashUsePresentationDependencies = {
  extractBashCommentLabel(command) {
    const firstLine = command.split('\n', 1)[0]!.trim()
    return firstLine.startsWith('# ') ? firstLine.slice(2) : undefined
  },
  getDisplayPath: path => `shown:${path}`,
  isFullscreenEnvEnabled: () => false,
  parseSedEditCommand: command =>
    command === 'sed-edit' ? { filePath: '/workspace/file.ts' } : null,
}

const resultDependencies: BashResultMessageDependencies = {
  removeSandboxViolationTags: text =>
    text.replace(
      /<sandbox_violations>[\s\S]*?<\/sandbox_violations>/g,
      '',
    ),
}

test('Bash presentation preserves use-message paths and truncation', () => {
  expect(
    renderToolUseMessage({}, { verbose: false }, useDependencies),
  ).toBeNull()
  expect(
    renderToolUseMessage(
      { command: 'sed-edit' },
      { verbose: false },
      useDependencies,
    ),
  ).toBe('shown:/workspace/file.ts')
  expect(
    renderToolUseMessage(
      { command: 'sed-edit' },
      { verbose: true },
      useDependencies,
    ),
  ).toBe('/workspace/file.ts')

  expect(
    collectText(
      renderToolUseMessage(
        { command: 'first\nsecond\nthird' },
        { verbose: false },
        useDependencies,
      ),
    ),
  ).toBe('first\nsecond…')

  const longCommand = 'x'.repeat(161)
  expect(
    collectText(
      renderToolUseMessage(
        { command: longCommand },
        { verbose: false },
        useDependencies,
      ),
    ),
  ).toBe(`${'x'.repeat(160)}…`)
  expect(
    renderToolUseMessage(
      { command: longCommand },
      { verbose: true },
      useDependencies,
    ),
  ).toBe(longCommand)
})

test('Bash presentation preserves fullscreen labels and tmux shortcuts', () => {
  const fullscreenDependencies: BashUsePresentationDependencies = {
    ...useDependencies,
    isFullscreenEnvEnabled: () => true,
  }
  const label = 'label '.repeat(30)
  expect(
    renderToolUseMessage(
      { command: `# ${label}\necho ignored` },
      { verbose: false },
      fullscreenDependencies,
    ),
  ).toBe(`${label.slice(0, 160)}…`)
  expect(formatBackgroundHintShortcut('ctrl+b', 'tmux')).toBe(
    'ctrl+b ctrl+b (twice)',
  )
  expect(formatBackgroundHintShortcut('alt+b', 'tmux')).toBe('alt+b')
  expect(formatBackgroundHintShortcut('ctrl+b', 'xterm')).toBe('ctrl+b')

  const hint = BackgroundHintView({ shortcut: 'ctrl+b ctrl+b (twice)' })
  const shortcut = findElementsByType(hint, KeyboardShortcutHint)[0]
  expect(shortcut?.props).toMatchObject({
    shortcut: 'ctrl+b ctrl+b (twice)',
    action: 'run in background',
    parens: true,
  })
})

test('Bash presentation preserves running, progress, and queued messages', () => {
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
          elapsedTimeSeconds: 3,
          totalLines: 4,
          totalBytes: 20,
          timeoutMs: 5000,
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
    elapsedTimeSeconds: 3,
    totalLines: 4,
    totalBytes: 20,
    timeoutMs: 5000,
    taskId: 'task-1',
    verbose: true,
  })
})

test('Bash presentation preserves result adapter and fallback errors', () => {
  const content = { stdout: 'ok', stderr: '', interrupted: false }
  const result = renderToolResultMessage(
    content,
    [{ data: { timeoutMs: 2500 } }],
    { verbose: true },
    resultDependencies,
  )
  expect(isValidElement(result)).toBeTrue()
  if (!isValidElement<Record<string, unknown>>(result)) {
    throw new Error('expected result element')
  }
  expect(result.type).toBe(BashToolResultMessage)
  expect(result.props).toMatchObject({
    content,
    verbose: true,
    timeoutMs: 2500,
    dependencies: resultDependencies,
  })

  const error = renderToolUseErrorMessage('failed', { verbose: false })
  expect(isValidElement(error)).toBeTrue()
  if (!isValidElement(error)) throw new Error('expected error element')
  expect(error.type).toBe(FallbackToolUseErrorMessage)
})

test('Bash result message preserves output cleanup and cwd warning', () => {
  const result = BashToolResultMessage({
    content: {
      stdout: 'stdout',
      stderr:
        'stderr\n<sandbox_violations>hidden</sandbox_violations>\nShell cwd was reset to /workspace',
    },
    verbose: true,
    dependencies: resultDependencies,
  })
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
  expect(collectText(result)).toContain('Shell cwd was reset to /workspace')
})

test('Bash result message preserves empty, background, image, and timeout states', () => {
  expect(
    collectText(
      BashToolResultMessage({
        content: {},
        verbose: false,
        dependencies: resultDependencies,
      }),
    ),
  ).toBe('(No output)')
  expect(
    collectText(
      BashToolResultMessage({
        content: { noOutputExpected: true },
        verbose: false,
        dependencies: resultDependencies,
      }),
    ),
  ).toBe('Done')
  expect(
    collectText(
      BashToolResultMessage({
        content: { returnCodeInterpretation: 'Accepted' },
        verbose: false,
        dependencies: resultDependencies,
      }),
    ),
  ).toBe('Accepted')

  const background = BashToolResultMessage({
    content: { backgroundTaskId: 'task-2' },
    verbose: false,
    dependencies: resultDependencies,
  })
  expect(collectText(background)).toBe('Running in the background ')
  expect(
    findElementsByType(background, KeyboardShortcutHint)[0]?.props,
  ).toMatchObject({ shortcut: '↓', action: 'manage', parens: true })

  expect(
    collectText(
      BashToolResultMessage({
        content: { isImage: true },
        verbose: false,
        timeoutMs: 1000,
        dependencies: resultDependencies,
      }),
    ),
  ).toBe('[Image data detected and sent to Claude]')

  const timed = BashToolResultMessage({
    content: { stdout: 'done' },
    verbose: false,
    timeoutMs: 1000,
    dependencies: resultDependencies,
  })
  expect(findElementsByType(timed, ShellTimeDisplay)[0]?.props).toMatchObject({
    timeoutMs: 1000,
  })
})

test('Bash Presentation has no Tool, SDK, runtime, or environment imports', () => {
  for (const file of ['BashToolResult.tsx', 'BashToolResultMessage.tsx']) {
    const source = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8')
      .split('//# sourceMappingURL', 1)[0]!
    expect(source).not.toContain("from '../../tools/")
    expect(source).not.toContain("from '../../Tool.js'")
    expect(source).not.toContain("from '../../utils/")
    expect(source).not.toContain('@anthropic-ai/sdk')
    expect(source).not.toContain("from 'zod/v4'")
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('useAppState')
    expect(source).not.toContain('useKeybinding')
  }
})
