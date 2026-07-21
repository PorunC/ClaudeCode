import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import { MessageResponse } from '../../components/MessageResponse.js'
import { Text } from '../../ink.js'
import {
  renderToolResultMessage,
  renderToolUseMessage,
} from './UI.js'

test('RemoteTrigger presentation preserves copy and result summary without importing the tool', () => {
  expect(renderToolUseMessage({ action: 'run', trigger_id: 'nightly' })).toBe(
    'run nightly',
  )
  expect(renderToolUseMessage({})).toBe('')

  const result = renderToolResultMessage({ status: 202, json: 'a\nb' })
  expect(isValidElement(result)).toBeTrue()
  if (!isValidElement<Record<string, unknown>>(result)) {
    throw new Error('expected RemoteTrigger result element')
  }
  expect(result.type).toBe(MessageResponse)
  const summary = result.props.children
  expect(isValidElement<Record<string, unknown>>(summary)).toBeTrue()
  if (!isValidElement<Record<string, unknown>>(summary)) {
    throw new Error('expected RemoteTrigger summary element')
  }
  expect(summary.type).toBe(Text)
  expect(summary.props.children).toEqual([
    'HTTP ',
    202,
    ' ',
    expect.objectContaining({
      props: {
        dimColor: true,
        children: ['(', 2, ' lines)'],
      },
    }),
  ])

  const source = readFileSync(new URL('./UI.tsx', import.meta.url), 'utf8')
    .split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain('RemoteTriggerTool.js')
})
