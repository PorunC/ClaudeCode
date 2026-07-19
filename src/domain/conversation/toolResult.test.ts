import { describe, expect, test } from 'bun:test'
import { CANCEL_MESSAGE } from './messageText.js'
import { createToolResultStopMessage } from './toolResult.js'

describe('tool result stop messages', () => {
  test('preserves the interrupted tool-result protocol', () => {
    expect(createToolResultStopMessage('tool-use-1')).toEqual({
      type: 'tool_result',
      content: CANCEL_MESSAGE,
      is_error: true,
      tool_use_id: 'tool-use-1',
    })
  })

  test('preserves the legacy message facade identity', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.createToolResultStopMessage).toBe(
      createToolResultStopMessage,
    )
  })
})
