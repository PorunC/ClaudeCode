export type ToolUseBlockLike = { type: 'tool_use' }

export type StreamingToolUse<ToolUseBlock extends ToolUseBlockLike> = {
  index: number
  contentBlock: ToolUseBlock
  unparsedToolInput: string
}

export type StreamingThinking = {
  thinking: string
  isStreaming: boolean
  streamingEndedAt?: number
}

export type StreamMessageHandlingRuntime = Readonly<{
  isConnectorTextEnabled(): boolean
  isConnectorTextBlock(value: unknown): boolean
  now(): number
}>

export type StreamMessageCallbacks<
  Message,
  ToolUseBlock extends ToolUseBlockLike,
> = Readonly<{
  onMessage(message: Message): void
  onUpdateLength(newContent: string): void
  onSetStreamMode(mode: string): void
  onStreamingToolUses(
    update: (
      current: StreamingToolUse<ToolUseBlock>[],
    ) => StreamingToolUse<ToolUseBlock>[],
  ): void
  onTombstone?(message: Message): void
  onStreamingThinking?(
    update: (
      current: StreamingThinking | null,
    ) => StreamingThinking | null,
  ): void
  onApiMetrics?(metrics: { ttftMs: number }): void
  onStreamingText?(
    update: (current: string | null) => string | null,
  ): void
}>

type ContentBlockLike = {
  type?: string
  thinking?: string
}

type DeltaLike = {
  type?: string
  text?: string
  partial_json?: string
  thinking?: string
}

type StreamEventLike = {
  type?: string
  index?: number
  content_block?: ContentBlockLike
  delta?: DeltaLike
}

type StreamEnvelope = {
  type?: string
  message?: unknown
  event?: StreamEventLike
  ttftMs?: number | null
}

/** Route one query event through the streaming state transitions. */
export function handleMessageFromStream<
  Message,
  ToolUseBlock extends ToolUseBlockLike,
>(
  runtime: StreamMessageHandlingRuntime,
  message: unknown,
  callbacks: StreamMessageCallbacks<Message, ToolUseBlock>,
): void {
  const envelope = message as StreamEnvelope

  if (
    envelope.type !== 'stream_event' &&
    envelope.type !== 'stream_request_start'
  ) {
    if (envelope.type === 'tombstone') {
      callbacks.onTombstone?.(envelope.message as Message)
      return
    }
    if (envelope.type === 'tool_use_summary') return

    if (envelope.type === 'assistant') {
      const content = (envelope.message as { content: ContentBlockLike[] })
        .content
      const thinkingBlock = content.find(block => block.type === 'thinking')
      if (thinkingBlock?.type === 'thinking') {
        callbacks.onStreamingThinking?.(() => ({
          thinking: thinkingBlock.thinking as string,
          isStreaming: false,
          streamingEndedAt: runtime.now(),
        }))
      }
    }

    // Clearing before the final message keeps the streaming-to-final render
    // transition in the same state batch, with no duplicate or empty frame.
    callbacks.onStreamingText?.(() => null)
    callbacks.onMessage(message as Message)
    return
  }

  if (envelope.type === 'stream_request_start') {
    callbacks.onSetStreamMode('requesting')
    return
  }

  const event = envelope.event as StreamEventLike
  if (event.type === 'message_start' && envelope.ttftMs != null) {
    callbacks.onApiMetrics?.({ ttftMs: envelope.ttftMs })
  }

  if (event.type === 'message_stop') {
    callbacks.onSetStreamMode('tool-use')
    callbacks.onStreamingToolUses(() => [])
    return
  }

  switch (event.type) {
    case 'content_block_start': {
      callbacks.onStreamingText?.(() => null)
      const contentBlock = event.content_block as ContentBlockLike
      if (
        runtime.isConnectorTextEnabled() &&
        runtime.isConnectorTextBlock(contentBlock)
      ) {
        callbacks.onSetStreamMode('responding')
        return
      }

      switch (contentBlock.type) {
        case 'thinking':
        case 'redacted_thinking':
          callbacks.onSetStreamMode('thinking')
          return
        case 'text':
          callbacks.onSetStreamMode('responding')
          return
        case 'tool_use':
          callbacks.onSetStreamMode('tool-input')
          callbacks.onStreamingToolUses(current => [
            ...current,
            {
              index: event.index as number,
              contentBlock: contentBlock as ToolUseBlock,
              unparsedToolInput: '',
            },
          ])
          return
        case 'server_tool_use':
        case 'web_search_tool_result':
        case 'code_execution_tool_result':
        case 'mcp_tool_use':
        case 'mcp_tool_result':
        case 'container_upload':
        case 'web_fetch_tool_result':
        case 'bash_code_execution_tool_result':
        case 'text_editor_code_execution_tool_result':
        case 'tool_search_tool_result':
        case 'compaction':
          callbacks.onSetStreamMode('tool-input')
          return
      }
      return
    }
    case 'content_block_delta': {
      const delta = event.delta as DeltaLike
      switch (delta.type) {
        case 'text_delta': {
          const deltaText = delta.text as string
          callbacks.onUpdateLength(deltaText)
          callbacks.onStreamingText?.(text => (text ?? '') + deltaText)
          return
        }
        case 'input_json_delta': {
          const partialJSON = delta.partial_json as string
          const index = event.index as number
          callbacks.onUpdateLength(partialJSON)
          callbacks.onStreamingToolUses(current => {
            const element = current.find(toolUse => toolUse.index === index)
            if (!element) return current
            return [
              ...current.filter(toolUse => toolUse !== element),
              {
                ...element,
                unparsedToolInput: element.unparsedToolInput + partialJSON,
              },
            ]
          })
          return
        }
        case 'thinking_delta':
          callbacks.onUpdateLength(delta.thinking as string)
          return
        case 'signature_delta':
          // Authentication signatures are not model output and must not
          // inflate response length or animated token metrics.
          return
        default:
          return
      }
    }
    case 'content_block_stop':
      return
    case 'message_delta':
      callbacks.onSetStreamMode('responding')
      return
    default:
      callbacks.onSetStreamMode('responding')
      return
  }
}
