import { describe, expect, test } from 'bun:test'
import type { HookEvent } from '../entrypoints/agentSdkTypes.js'
import type { RenderableMessage } from '../types/message.js'
import type { MessageLookups } from '../presentation/messages/messageLookups.js'
import { shouldRenderStatically } from './MessageRow.js'

function createLookups(): MessageLookups {
  return {
    siblingToolUseIDs: new Map(),
    progressMessagesByToolUseID: new Map(),
    inProgressHookCounts: new Map(),
    resolvedHookCounts: new Map(),
    toolResultByToolUseID: new Map(),
    toolUseByToolUseID: new Map(),
    normalizedMessageCount: 0,
    resolvedToolUseIDs: new Set(),
    erroredToolUseIDs: new Set(),
  }
}

const toolMessage = {
  type: 'assistant',
  message: {
    content: [{ type: 'tool_use', id: 'tool-1', name: 'Read', input: {} }],
  },
} as unknown as RenderableMessage

describe('message row static rendering policy', () => {
  test('renders every message statically in transcript mode', () => {
    expect(
      shouldRenderStatically(
        { type: 'system', subtype: 'api_error' },
        new Set(),
        new Set(),
        new Set(),
        'transcript',
        createLookups(),
      ),
    ).toBe(true)
  })

  test('keeps transient system and collapsed rows dynamic in prompt mode', () => {
    const lookups = createLookups()
    expect(
      shouldRenderStatically(
        { type: 'system', subtype: 'api_error' },
        new Set(),
        new Set(),
        new Set(),
        'prompt',
        lookups,
      ),
    ).toBe(false)
    expect(
      shouldRenderStatically(
        { type: 'collapsed_read_search' } as RenderableMessage,
        new Set(),
        new Set(),
        new Set(),
        'prompt',
        lookups,
      ),
    ).toBe(false)
  })

  test('waits for streaming, execution, hooks, and sibling tools', () => {
    const lookups = createLookups()
    lookups.resolvedToolUseIDs.add('tool-1')

    expect(
      shouldRenderStatically(
        toolMessage,
        new Set(['tool-1']),
        new Set(),
        new Set(),
        'prompt',
        lookups,
      ),
    ).toBe(false)
    expect(
      shouldRenderStatically(
        toolMessage,
        new Set(),
        new Set(['tool-1']),
        new Set(),
        'prompt',
        lookups,
      ),
    ).toBe(false)

    lookups.inProgressHookCounts.set(
      'tool-1',
      new Map<HookEvent, number>([['PostToolUse', 1]]),
    )
    expect(
      shouldRenderStatically(
        toolMessage,
        new Set(),
        new Set(),
        new Set(),
        'prompt',
        lookups,
      ),
    ).toBe(false)

    lookups.inProgressHookCounts.clear()
    expect(
      shouldRenderStatically(
        toolMessage,
        new Set(),
        new Set(),
        new Set(['tool-1', 'tool-2']),
        'prompt',
        lookups,
      ),
    ).toBe(false)
    lookups.resolvedToolUseIDs.add('tool-2')
    expect(
      shouldRenderStatically(
        toolMessage,
        new Set(),
        new Set(),
        new Set(['tool-1', 'tool-2']),
        'prompt',
        lookups,
      ),
    ).toBe(true)
  })

  test('waits for server and grouped tool results', () => {
    const lookups = createLookups()
    const serverToolMessage = {
      type: 'assistant',
      message: { content: [{ type: 'server_tool_use', id: 'server-1' }] },
    } as unknown as RenderableMessage
    const groupedMessage = {
      type: 'grouped_tool_use',
      messages: [toolMessage],
    } as unknown as RenderableMessage

    expect(
      shouldRenderStatically(
        serverToolMessage,
        new Set(),
        new Set(),
        new Set(),
        'prompt',
        lookups,
      ),
    ).toBe(false)
    expect(
      shouldRenderStatically(
        groupedMessage,
        new Set(),
        new Set(),
        new Set(),
        'prompt',
        lookups,
      ),
    ).toBe(false)

    lookups.resolvedToolUseIDs.add('server-1')
    lookups.resolvedToolUseIDs.add('tool-1')
    expect(
      shouldRenderStatically(
        serverToolMessage,
        new Set(),
        new Set(),
        new Set(),
        'prompt',
        lookups,
      ),
    ).toBe(true)
    expect(
      shouldRenderStatically(
        groupedMessage,
        new Set(),
        new Set(),
        new Set(),
        'prompt',
        lookups,
      ),
    ).toBe(true)
  })
})
