import { describe, expect, test } from 'bun:test'
import type { Progress } from '../../Tool.js'
import {
  createProgressMessage,
  createToolUseSummaryMessage,
} from './createProgressMessage.js'

function expectEnvelope(message: { uuid?: unknown; timestamp?: unknown }): void {
  expect(typeof message.uuid).toBe('string')
  expect(Number.isNaN(Date.parse(message.timestamp as string))).toBe(false)
}

describe('progress message infrastructure factory', () => {
  test('constructs progress envelopes without projecting their payload', () => {
    const data = {
      type: 'hook_progress',
      hookEvent: 'PreToolUse',
      hookName: 'verify',
      command: 'verify',
    } satisfies Progress
    const message = createProgressMessage({
      toolUseID: 'tool-1',
      parentToolUseID: 'parent-1',
      data,
    })

    expect(message).toMatchObject({
      type: 'progress',
      toolUseID: 'tool-1',
      parentToolUseID: 'parent-1',
    })
    expect(message.data).toBe(data)
    expectEnvelope(message)
  })

  test('constructs SDK tool-use summary envelopes', () => {
    const toolUseIds = ['tool-1', 'tool-2']
    const message = createToolUseSummaryMessage('Read two files', toolUseIds)

    expect(message).toMatchObject({
      type: 'tool_use_summary',
      summary: 'Read two files',
      precedingToolUseIds: ['tool-1', 'tool-2'],
    })
    expect(message.precedingToolUseIds).toBe(toolUseIds)
    expectEnvelope(message)
  })

  test('preserves both legacy message facade identities', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.createProgressMessage).toBe(createProgressMessage)
    expect(legacy.createToolUseSummaryMessage).toBe(
      createToolUseSummaryMessage,
    )
  })
})
