import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { PowerShellTool } from './PowerShellTool.js'
import {
  renderToolResultMessage as compatibilityResultRenderer,
  renderToolUseErrorMessage as compatibilityErrorRenderer,
  renderToolUseMessage as compatibilityUseRenderer,
  renderToolUseProgressMessage as compatibilityProgressRenderer,
  renderToolUseQueuedMessage as compatibilityQueuedRenderer,
} from './UI.js'
import {
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseProgressMessage,
  renderToolUseQueuedMessage,
} from './presentationRuntime.js'

test('PowerShell runtime preserves facade and Tool renderer identities', () => {
  expect(compatibilityResultRenderer).toBe(renderToolResultMessage)
  expect(compatibilityErrorRenderer).toBe(renderToolUseErrorMessage)
  expect(compatibilityUseRenderer).toBe(renderToolUseMessage)
  expect(compatibilityProgressRenderer).toBe(renderToolUseProgressMessage)
  expect(compatibilityQueuedRenderer).toBe(renderToolUseQueuedMessage)

  expect(PowerShellTool.renderToolResultMessage).toBe(renderToolResultMessage)
  expect(PowerShellTool.renderToolUseErrorMessage).toBe(
    renderToolUseErrorMessage,
  )
  expect(PowerShellTool.renderToolUseMessage).toBe(renderToolUseMessage)
  expect(PowerShellTool.renderToolUseProgressMessage).toBe(
    renderToolUseProgressMessage,
  )
  expect(PowerShellTool.renderToolUseQueuedMessage).toBe(
    renderToolUseQueuedMessage,
  )
})

test('PowerShell production source does not import the compatibility facade', () => {
  const toolSource = readFileSync(
    new URL('./PowerShellTool.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(toolSource).not.toContain("from './UI.js'")

  const facadeSource = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  )
  expect(facadeSource).not.toContain('@anthropic-ai/sdk')
  expect(facadeSource).not.toContain("from '../../Tool.js'")
  expect(facadeSource).not.toContain("from './PowerShellTool.js'")
})

test('PowerShell runtime preserves command rendering options', () => {
  expect(
    renderToolUseMessage(
      { command: 'Get-ChildItem' },
      { verbose: false, theme: 'dark' as never },
    ),
  ).toBe('Get-ChildItem')
  expect(
    renderToolUseMessage(
      { command: 'Get-ChildItem' },
      { verbose: true, theme: 'dark' as never },
    ),
  ).toBe('Get-ChildItem')
})
