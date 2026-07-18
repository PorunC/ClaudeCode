import { describe, expect, test } from 'bun:test'
import type {
  AttachmentMessage,
  NormalizedAssistantMessage,
  NormalizedUserMessage,
  SystemMessage,
} from '../../types/message.js'
import { reorderMessagesInUI } from './messageOrdering.js'

function toolUse(uuid: string, id = 'tool-1'): NormalizedAssistantMessage {
  return {
    type: 'assistant',
    uuid,
    message: {
      content: [{ type: 'tool_use', id, name: 'Read', input: {} }],
    },
  }
}

function hook(
  uuid: string,
  hookEvent: 'PreToolUse' | 'PostToolUse',
  toolUseID = 'tool-1',
): AttachmentMessage {
  return {
    type: 'attachment',
    uuid,
    attachment: {
      type: 'hook_success',
      hookEvent,
      toolUseID,
    },
  }
}

function toolResult(
  uuid: string,
  toolUseID = 'tool-1',
): NormalizedUserMessage {
  return {
    type: 'user',
    uuid,
    message: {
      content: [{ type: 'tool_result', tool_use_id: toolUseID }],
    },
  }
}

function text(uuid: string): NormalizedUserMessage {
  return {
    type: 'user',
    uuid,
    message: { content: [{ type: 'text', text: uuid }] },
  }
}

function apiError(uuid: string): SystemMessage {
  return { type: 'system', subtype: 'api_error', uuid }
}

describe('message presentation ordering', () => {
  test('places hook and result rows next to their tool use', () => {
    const use = toolUse('use')
    const pre = hook('pre', 'PreToolUse')
    const result = toolResult('result')
    const post = hook('post', 'PostToolUse')
    const standalone = text('standalone')
    const input = [use, standalone, post, result, pre]

    const ordered = reorderMessagesInUI(input, [])

    expect(ordered).toEqual([use, pre, result, post, standalone])
    expect(input).toEqual([use, standalone, post, result, pre])
  })

  test('uses the last duplicate tool row while emitting a group once', () => {
    const first = toolUse('first')
    const last = toolUse('last')
    const result = toolResult('result')

    expect(reorderMessagesInUI([first, result, last], [])).toEqual([
      last,
      result,
    ])
  })

  test('retains only a final API error row', () => {
    const first = apiError('first-error')
    const middle = text('middle')
    const last = apiError('last-error')

    expect(reorderMessagesInUI([first, middle, last], [])).toEqual([
      middle,
      last,
    ])
    expect(reorderMessagesInUI([first, last, middle], [])).toEqual([middle])
  })

  test('appends streaming tool rows and drops orphaned protocol rows', () => {
    const orphanPre = hook('orphan-pre', 'PreToolUse', 'missing')
    const orphanResult = toolResult('orphan-result', 'missing')
    const standalone = text('standalone')
    const streaming = toolUse('streaming', 'streaming-tool')

    expect(
      reorderMessagesInUI(
        [orphanPre, standalone, orphanResult],
        [streaming],
      ),
    ).toEqual([standalone, streaming])
  })

  test('preserves the legacy message facade identity', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.reorderMessagesInUI).toBe(reorderMessagesInUI)
  })
})
