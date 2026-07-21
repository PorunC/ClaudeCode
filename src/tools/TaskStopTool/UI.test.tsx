import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import {
  renderToolResultMessage,
  renderToolUseMessage,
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

test('TaskStop presentation preserves command summaries without importing the tool', () => {
  expect(renderToolUseMessage()).toBe('')
  expect(
    collectText(
      renderToolResultMessage({ command: 'bun run build' }, [], {
        verbose: false,
      }),
    ),
  ).toBe('bun run build · stopped')

  expect(
    collectText(
      renderToolResultMessage(
        { command: 'first\nsecond\nthird' },
        [],
        { verbose: false },
      ),
    ),
  ).toBe('first\nsecond… · stopped')

  expect(
    collectText(
      renderToolResultMessage({ command: 'x'.repeat(161) }, [], {
        verbose: false,
      }),
    ),
  ).toBe(`${'x'.repeat(160)}… · stopped`)

  expect(
    collectText(
      renderToolResultMessage(
        { command: 'first\nsecond\nthird' },
        [],
        { verbose: true },
      ),
    ),
  ).toBe('first\nsecond\nthird · stopped')

  expect(
    collectText(renderToolResultMessage({}, [], { verbose: false })),
  ).toBe(' · stopped')

  const source = readFileSync(new URL('./UI.tsx', import.meta.url), 'utf8')
    .split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain('TaskStopTool.js')
})
