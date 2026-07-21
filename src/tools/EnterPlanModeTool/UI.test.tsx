import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import {
  renderToolResultMessage,
  renderToolUseMessage,
  renderToolUseRejectedMessage,
} from './UI.js'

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

test('EnterPlanMode presentation preserves result and rejection copy without importing tool contracts', () => {
  expect(renderToolUseMessage()).toBeNull()
  expect(
    collectText(renderToolResultMessage({}, [], { theme: 'dark' })),
  ).toContain('Entered plan mode')
  expect(
    collectText(renderToolResultMessage({}, [], { theme: 'dark' })),
  ).toContain(
    'Claude is now exploring and designing an implementation approach.',
  )
  expect(collectText(renderToolUseRejectedMessage())).toContain(
    'User declined to enter plan mode',
  )

  const source = readFileSync(new URL('./UI.tsx', import.meta.url), 'utf8')
    .split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain('EnterPlanModeTool.js')
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain("from '../../types/message.js'")
  expect(source).not.toContain("from '../../utils/theme.js'")
})
