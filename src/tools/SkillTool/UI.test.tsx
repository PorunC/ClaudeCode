import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { Byline } from '../../components/design-system/Byline.js'
import { isValidElement } from 'react'
import type React from 'react'
import { SkillTool } from './SkillTool.js'
import {
  renderToolResultMessage as compatibilityResultRenderer,
  renderToolUseErrorMessage as compatibilityErrorRenderer,
  renderToolUseMessage as compatibilityUseRenderer,
  renderToolUseProgressMessage as compatibilityProgressRenderer,
  renderToolUseRejectedMessage as compatibilityRejectedRenderer,
} from './UI.js'
import {
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseProgressMessage,
  renderToolUseRejectedMessage,
} from './presentationRuntime.js'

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

test('Skill runtime preserves facade and Tool renderer identities', () => {
  expect(compatibilityResultRenderer).toBe(renderToolResultMessage)
  expect(compatibilityErrorRenderer).toBe(renderToolUseErrorMessage)
  expect(compatibilityUseRenderer).toBe(renderToolUseMessage)
  expect(compatibilityProgressRenderer).toBe(renderToolUseProgressMessage)
  expect(compatibilityRejectedRenderer).toBe(renderToolUseRejectedMessage)

  expect(SkillTool.renderToolResultMessage).toBe(renderToolResultMessage)
  expect(SkillTool.renderToolUseErrorMessage).toBe(renderToolUseErrorMessage)
  expect(SkillTool.renderToolUseMessage).toBe(renderToolUseMessage)
  expect(SkillTool.renderToolUseProgressMessage).toBe(
    renderToolUseProgressMessage,
  )
  expect(SkillTool.renderToolUseRejectedMessage).toBe(
    renderToolUseRejectedMessage,
  )
})

test('Skill production source does not import the compatibility facade', () => {
  const toolSource = readFileSync(
    new URL('./SkillTool.ts', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(toolSource).not.toContain("from './UI.js'")

  const facadeSource = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  )
  expect(facadeSource).not.toContain('@anthropic-ai/sdk')
  expect(facadeSource).not.toContain("from '../../Tool.js'")
  expect(facadeSource).not.toContain("from './SkillTool.js'")
})

test('Skill runtime composes established pluralization', () => {
  const result = renderToolResultMessage({
    success: true,
    commandName: 'review',
    allowedTools: ['Read', 'Grep'],
    status: 'inline',
  })
  expect(findElementByType(result, Byline)?.props.children).toEqual([
    'Successfully loaded skill',
    '2 tools allowed',
  ])
})
