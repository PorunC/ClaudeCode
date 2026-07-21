import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { join } from 'path'
import { isValidElement } from 'react'
import { BashTool } from './BashTool.js'
import BashToolResultMessage from './BashToolResultMessage.js'
import {
  BackgroundHint as compatibilityBackgroundHint,
  renderToolResultMessage as compatibilityResultRenderer,
  renderToolUseErrorMessage as compatibilityErrorRenderer,
  renderToolUseMessage as compatibilityUseRenderer,
  renderToolUseProgressMessage as compatibilityProgressRenderer,
  renderToolUseQueuedMessage as compatibilityQueuedRenderer,
} from './UI.js'
import {
  BackgroundHint,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseProgressMessage,
  renderToolUseQueuedMessage,
} from './presentationRuntime.js'
import { getCwd } from '../../utils/cwd.js'
import { BashToolResultMessage as BashToolResultPresentationMessage } from '../../presentation/shell/BashToolResultMessage.js'

test('Bash runtime preserves facade and production renderer identities', () => {
  expect(compatibilityBackgroundHint).toBe(BackgroundHint)
  expect(compatibilityResultRenderer).toBe(renderToolResultMessage)
  expect(compatibilityErrorRenderer).toBe(renderToolUseErrorMessage)
  expect(compatibilityUseRenderer).toBe(renderToolUseMessage)
  expect(compatibilityProgressRenderer).toBe(renderToolUseProgressMessage)
  expect(compatibilityQueuedRenderer).toBe(renderToolUseQueuedMessage)

  expect(BashTool.renderToolResultMessage).toBe(renderToolResultMessage)
  expect(BashTool.renderToolUseErrorMessage).toBe(renderToolUseErrorMessage)
  expect(BashTool.renderToolUseMessage).toBe(renderToolUseMessage)
  expect(BashTool.renderToolUseProgressMessage).toBe(
    renderToolUseProgressMessage,
  )
  expect(BashTool.renderToolUseQueuedMessage).toBe(renderToolUseQueuedMessage)
})

test('Bash production callers do not import the compatibility facade', () => {
  for (const file of [
    './BashTool.tsx',
    '../PowerShellTool/PowerShellTool.tsx',
    '../AgentTool/implementation.tsx',
  ]) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8').split(
      '//# sourceMappingURL',
      1,
    )[0]!
    expect(source).not.toContain('BashTool/UI.js')
    if (file === './BashTool.tsx') {
      expect(source).not.toContain("from './UI.js'")
    }
  }
})

test('Bash runtime owns background task effects and the exact environment gate', () => {
  const runtimeSource = readFileSync(
    new URL('./presentationRuntime.tsx', import.meta.url),
    'utf8',
  )
  expect(runtimeSource).toContain(
    'backgroundAll(() => store.getState(), setAppState)',
  )
  expect(runtimeSource).toContain(
    "useKeybinding('task:background', handleBackground, { context: 'Task' })",
  )
  expect(runtimeSource).toContain(
    'process.env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS',
  )
  expect(runtimeSource.indexOf("useKeybinding('task:background'")).toBeLessThan(
    runtimeSource.indexOf(
      'process.env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS',
    ),
  )

  const facadeSource = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  )
  expect(facadeSource).not.toContain('process.env')
  expect(facadeSource).not.toContain('backgroundAll')
  expect(facadeSource).not.toContain('useAppState')
})

test('Bash runtime preserves sed display path composition', () => {
  const filePath = join(getCwd(), 'runtime-bash.txt')
  expect(
    renderToolUseMessage(
      { command: `sed -i 's/old/new/' ${filePath}` },
      { verbose: false, theme: 'dark' as never },
    ),
  ).toBe('runtime-bash.txt')
  expect(
    renderToolUseMessage(
      { command: `sed -i 's/old/new/' ${filePath}` },
      { verbose: true, theme: 'dark' as never },
    ),
  ).toBe(filePath)
})

test('Bash result compatibility component composes sandbox cleanup', () => {
  const result = BashToolResultMessage({
    content: {
      stdout: '',
      stderr:
        'visible<sandbox_violations>hidden</sandbox_violations>',
    },
    verbose: false,
  })
  expect(isValidElement<Record<string, unknown>>(result)).toBeTrue()
  if (!isValidElement<Record<string, unknown>>(result)) {
    throw new Error('expected Bash result presentation element')
  }
  expect(result.type).toBe(BashToolResultPresentationMessage)
  const dependencies = result.props.dependencies as {
    removeSandboxViolationTags(text: string): string
  }
  expect(
    dependencies.removeSandboxViolationTags(
      'visible<sandbox_violations>hidden</sandbox_violations>',
    ),
  ).toBe('visible')
})
