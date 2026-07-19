import { describe, expect, test } from 'bun:test'
import {
  handleMessageFromStream,
  type StreamMessageCallbacks,
  type StreamMessageHandlingRuntime,
  type StreamingThinking,
  type StreamingToolUse,
  type ToolUseBlockLike,
} from './streamMessageHandling.js'

type TestMessage = {
  type: string
  [key: string]: unknown
}

type TestToolUseBlock = ToolUseBlockLike & {
  id: string
  name: string
  input: unknown
}

type RuntimeHarness = {
  runtime: StreamMessageHandlingRuntime
  gateChecks: number
  connectorChecks: unknown[]
}

type CallbackHarness = {
  callbacks: StreamMessageCallbacks<TestMessage, TestToolUseBlock>
  events: string[]
  messages: TestMessage[]
  tombstones: TestMessage[]
  lengths: string[]
  modes: string[]
  toolUses: StreamingToolUse<TestToolUseBlock>[]
  toolUseIdentity: boolean[]
  thinking: StreamingThinking | null
  metrics: Array<{ ttftMs: number }>
  streamingText: string | null
}

function createRuntime({
  connectorTextEnabled = false,
  connectorText = false,
  now = 1234,
}: {
  connectorTextEnabled?: boolean
  connectorText?: boolean
  now?: number
} = {}): RuntimeHarness {
  const harness: RuntimeHarness = {
    gateChecks: 0,
    connectorChecks: [],
    runtime: {
      isConnectorTextEnabled() {
        harness.gateChecks++
        return connectorTextEnabled
      },
      isConnectorTextBlock(value) {
        harness.connectorChecks.push(value)
        return connectorText
      },
      now: () => now,
    },
  }
  return harness
}

function createCallbacks({
  toolUses = [],
  streamingText = 'partial',
}: {
  toolUses?: StreamingToolUse<TestToolUseBlock>[]
  streamingText?: string | null
} = {}): CallbackHarness {
  const harness = {
    events: [] as string[],
    messages: [] as TestMessage[],
    tombstones: [] as TestMessage[],
    lengths: [] as string[],
    modes: [] as string[],
    toolUses,
    toolUseIdentity: [] as boolean[],
    thinking: null as StreamingThinking | null,
    metrics: [] as Array<{ ttftMs: number }>,
    streamingText,
  }
  const callbacks: StreamMessageCallbacks<TestMessage, TestToolUseBlock> = {
    onMessage(message) {
      harness.events.push('message')
      harness.messages.push(message)
    },
    onUpdateLength(content) {
      harness.events.push(`length:${content}`)
      harness.lengths.push(content)
    },
    onSetStreamMode(mode) {
      harness.events.push(`mode:${mode}`)
      harness.modes.push(mode)
    },
    onStreamingToolUses(update) {
      harness.events.push('tool-uses')
      const previous = harness.toolUses
      harness.toolUses = update(previous)
      harness.toolUseIdentity.push(harness.toolUses === previous)
    },
    onTombstone(message) {
      harness.events.push('tombstone')
      harness.tombstones.push(message)
    },
    onStreamingThinking(update) {
      harness.events.push('thinking')
      harness.thinking = update(harness.thinking)
    },
    onApiMetrics(metrics) {
      harness.events.push('metrics')
      harness.metrics.push(metrics)
    },
    onStreamingText(update) {
      harness.events.push('streaming-text')
      harness.streamingText = update(harness.streamingText)
    },
  }
  return Object.assign(harness, { callbacks })
}

function handle(
  message: unknown,
  callbacks: CallbackHarness,
  runtime: RuntimeHarness = createRuntime(),
): void {
  handleMessageFromStream<TestMessage, TestToolUseBlock>(
    runtime.runtime,
    message,
    callbacks.callbacks,
  )
}

describe('stream message application handling', () => {
  test('finalizes complete messages and captures assistant thinking first', () => {
    const callbacks = createCallbacks()
    const runtime = createRuntime({ now: 9876 })
    const assistant = {
      type: 'assistant',
      message: {
        content: [
          { type: 'text', text: 'answer' },
          { type: 'thinking', thinking: 'reasoning' },
        ],
      },
    }

    handle(assistant, callbacks, runtime)

    expect(callbacks.events).toEqual([
      'thinking',
      'streaming-text',
      'message',
    ])
    expect(callbacks.thinking).toEqual({
      thinking: 'reasoning',
      isStreaming: false,
      streamingEndedAt: 9876,
    })
    expect(callbacks.streamingText).toBeNull()
    expect(callbacks.messages[0]).toBe(assistant)
  })

  test('routes tombstones and ignores tool-use summaries', () => {
    const callbacks = createCallbacks()
    const target = { type: 'user', uuid: 'target' }

    handle({ type: 'tombstone', message: target }, callbacks)
    handle({ type: 'tool_use_summary' }, callbacks)

    expect(callbacks.events).toEqual(['tombstone'])
    expect(callbacks.tombstones).toEqual([target])
    expect(callbacks.messages).toEqual([])
  })

  test('handles request, start metrics, and stop transitions in order', () => {
    const toolUse = {
      index: 1,
      contentBlock: {
        type: 'tool_use' as const,
        id: 'tool-1',
        name: 'Read',
        input: {},
      },
      unparsedToolInput: '{}',
    }
    const callbacks = createCallbacks({ toolUses: [toolUse] })

    handle({ type: 'stream_request_start' }, callbacks)
    handle(
      {
        type: 'stream_event',
        ttftMs: 0,
        event: { type: 'message_start' },
      },
      callbacks,
    )
    handle(
      { type: 'stream_event', event: { type: 'message_stop' } },
      callbacks,
    )

    expect(callbacks.events).toEqual([
      'mode:requesting',
      'metrics',
      'mode:responding',
      'mode:tool-use',
      'tool-uses',
    ])
    expect(callbacks.metrics).toEqual([{ ttftMs: 0 }])
    expect(callbacks.toolUses).toEqual([])
  })

  test('maps content-block starts to modes and appends tool uses', () => {
    const modes = new Map<string, string>([
      ['thinking', 'thinking'],
      ['redacted_thinking', 'thinking'],
      ['text', 'responding'],
      ['server_tool_use', 'tool-input'],
      ['web_search_tool_result', 'tool-input'],
      ['code_execution_tool_result', 'tool-input'],
      ['mcp_tool_use', 'tool-input'],
      ['mcp_tool_result', 'tool-input'],
      ['container_upload', 'tool-input'],
      ['web_fetch_tool_result', 'tool-input'],
      ['bash_code_execution_tool_result', 'tool-input'],
      ['text_editor_code_execution_tool_result', 'tool-input'],
      ['tool_search_tool_result', 'tool-input'],
      ['compaction', 'tool-input'],
    ])

    for (const [type, expectedMode] of modes) {
      const callbacks = createCallbacks()
      handle(
        {
          type: 'stream_event',
          event: { type: 'content_block_start', content_block: { type } },
        },
        callbacks,
      )
      expect(callbacks.modes).toEqual([expectedMode])
      expect(callbacks.streamingText).toBeNull()
    }

    const callbacks = createCallbacks()
    const contentBlock = {
      type: 'tool_use' as const,
      id: 'tool-1',
      name: 'Read',
      input: {},
    }
    handle(
      {
        type: 'stream_event',
        event: {
          type: 'content_block_start',
          index: 4,
          content_block: contentBlock,
        },
      },
      callbacks,
    )

    expect(callbacks.modes).toEqual(['tool-input'])
    expect(callbacks.toolUses).toEqual([
      { index: 4, contentBlock, unparsedToolInput: '' },
    ])
    expect(callbacks.toolUses[0]!.contentBlock).toBe(contentBlock)
  })

  test('short-circuits connector blocks only when the gate is enabled', () => {
    const contentBlock = { type: 'connector_text', text: 'connector' }
    const enabledCallbacks = createCallbacks()
    const enabledRuntime = createRuntime({
      connectorTextEnabled: true,
      connectorText: true,
    })
    handle(
      {
        type: 'stream_event',
        event: { type: 'content_block_start', content_block: contentBlock },
      },
      enabledCallbacks,
      enabledRuntime,
    )

    expect(enabledCallbacks.modes).toEqual(['responding'])
    expect(enabledRuntime.gateChecks).toBe(1)
    expect(enabledRuntime.connectorChecks).toEqual([contentBlock])

    const disabledCallbacks = createCallbacks()
    const disabledRuntime = createRuntime({ connectorTextEnabled: false })
    handle(
      {
        type: 'stream_event',
        event: { type: 'content_block_start', content_block: contentBlock },
      },
      disabledCallbacks,
      disabledRuntime,
    )

    expect(disabledCallbacks.modes).toEqual([])
    expect(disabledRuntime.gateChecks).toBe(1)
    expect(disabledRuntime.connectorChecks).toEqual([])
  })

  test('accumulates text and tool-input deltas with established ordering', () => {
    const first = {
      index: 1,
      contentBlock: {
        type: 'tool_use' as const,
        id: 'one',
        name: 'Read',
        input: {},
      },
      unparsedToolInput: '{',
    }
    const second = {
      index: 2,
      contentBlock: {
        type: 'tool_use' as const,
        id: 'two',
        name: 'Grep',
        input: {},
      },
      unparsedToolInput: '',
    }
    const callbacks = createCallbacks({
      toolUses: [first, second],
      streamingText: null,
    })

    handle(
      {
        type: 'stream_event',
        event: {
          type: 'content_block_delta',
          delta: { type: 'text_delta', text: 'hello' },
        },
      },
      callbacks,
    )
    handle(
      {
        type: 'stream_event',
        event: {
          type: 'content_block_delta',
          index: 1,
          delta: { type: 'input_json_delta', partial_json: '"x"}' },
        },
      },
      callbacks,
    )

    expect(callbacks.lengths).toEqual(['hello', '"x"}'])
    expect(callbacks.streamingText).toBe('hello')
    expect(callbacks.toolUses).toEqual([
      second,
      { ...first, unparsedToolInput: '{"x"}' },
    ])
    expect(callbacks.toolUseIdentity).toEqual([false])
  })

  test('preserves tool-use array identity when a delta index is missing', () => {
    const toolUses = [
      {
        index: 1,
        contentBlock: {
          type: 'tool_use' as const,
          id: 'one',
          name: 'Read',
          input: {},
        },
        unparsedToolInput: '',
      },
    ]
    const callbacks = createCallbacks({ toolUses })

    handle(
      {
        type: 'stream_event',
        event: {
          type: 'content_block_delta',
          index: 99,
          delta: { type: 'input_json_delta', partial_json: '{}' },
        },
      },
      callbacks,
    )

    expect(callbacks.toolUses).toBe(toolUses)
    expect(callbacks.toolUseIdentity).toEqual([true])
    expect(callbacks.lengths).toEqual(['{}'])
  })

  test('counts thinking but excludes signatures and ignores stop events', () => {
    const callbacks = createCallbacks()

    handle(
      {
        type: 'stream_event',
        event: {
          type: 'content_block_delta',
          delta: { type: 'thinking_delta', thinking: 'thought' },
        },
      },
      callbacks,
    )
    handle(
      {
        type: 'stream_event',
        event: {
          type: 'content_block_delta',
          delta: { type: 'signature_delta', signature: 'secret' },
        },
      },
      callbacks,
    )
    handle(
      {
        type: 'stream_event',
        event: { type: 'content_block_stop' },
      },
      callbacks,
    )

    expect(callbacks.lengths).toEqual(['thought'])
    expect(callbacks.events).toEqual(['length:thought'])
  })

  test('uses responding for message deltas and unknown stream events', () => {
    const callbacks = createCallbacks()

    handle(
      { type: 'stream_event', event: { type: 'message_delta' } },
      callbacks,
    )
    handle(
      { type: 'stream_event', event: { type: 'future_event' } },
      callbacks,
    )

    expect(callbacks.modes).toEqual(['responding', 'responding'])
  })
})
