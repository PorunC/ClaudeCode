import { feature } from 'bun:bundle'
import type {
  BetaToolUseBlock,
} from '@anthropic-ai/sdk/resources/beta/messages/messages.mjs'
import {
  handleMessageFromStream as handleMessageFromStreamCore,
  type StreamingThinking as ApplicationStreamingThinking,
  type StreamingToolUse as ApplicationStreamingToolUse,
  type StreamMessageHandlingRuntime,
} from '../application/conversation/streamMessageHandling.js'
import type { SpinnerMode } from '../components/Spinner/types.js'
import { isConnectorTextBlock } from '../types/connectorText.js'
import type {
  Message,
  RequestStartEvent,
  StreamEvent,
  TombstoneMessage,
  ToolUseSummaryMessage,
} from '../types/message.js'

export type StreamingToolUse = ApplicationStreamingToolUse<BetaToolUseBlock>
export type StreamingThinking = ApplicationStreamingThinking

const streamMessageHandlingRuntime: StreamMessageHandlingRuntime =
  Object.freeze({
    isConnectorTextEnabled: () => feature('CONNECTOR_TEXT') ? true : false,
    isConnectorTextBlock,
    now: () => Date.now(),
  })

/** Bind concrete query, SDK, UI, feature, and clock types to stream handling. */
export function handleMessageFromStream(
  message:
    | Message
    | TombstoneMessage
    | StreamEvent
    | RequestStartEvent
    | ToolUseSummaryMessage,
  onMessage: (message: Message) => void,
  onUpdateLength: (newContent: string) => void,
  onSetStreamMode: (mode: SpinnerMode) => void,
  onStreamingToolUses: (
    update: (current: StreamingToolUse[]) => StreamingToolUse[],
  ) => void,
  onTombstone?: (message: Message) => void,
  onStreamingThinking?: (
    update: (current: StreamingThinking | null) => StreamingThinking | null,
  ) => void,
  onApiMetrics?: (metrics: { ttftMs: number }) => void,
  onStreamingText?: (update: (current: string | null) => string | null) => void,
): void {
  handleMessageFromStreamCore<Message, BetaToolUseBlock>(
    streamMessageHandlingRuntime,
    message,
    {
      onMessage,
      onUpdateLength,
      onSetStreamMode,
      onStreamingToolUses,
      onTombstone,
      onStreamingThinking,
      onApiMetrics,
      onStreamingText,
    },
  )
}
