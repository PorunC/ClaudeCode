import { feature } from 'bun:bundle'
import { describe, expect, test } from 'bun:test'
import {
  handleMessageFromStream as handleMessageFromStreamCore,
} from '../application/conversation/streamMessageHandling.js'
import { isConnectorTextBlock } from '../types/connectorText.js'
import type { Message } from '../types/message.js'
import { handleMessageFromStream } from './streamMessageHandling.js'

function collectWithComposition(message: unknown): string[] {
  const modes: string[] = []
  handleMessageFromStream(
    message as Message,
    () => {},
    () => {},
    mode => modes.push(mode),
    () => {},
  )
  return modes
}

function collectWithCore(message: unknown): string[] {
  const modes: string[] = []
  handleMessageFromStreamCore<Message, { type: 'tool_use' }>(
    {
      isConnectorTextEnabled: () =>
        feature('CONNECTOR_TEXT') ? true : false,
      isConnectorTextBlock,
      now: () => Date.now(),
    },
    message,
    {
      onMessage: () => {},
      onUpdateLength: () => {},
      onSetStreamMode: mode => modes.push(mode),
      onStreamingToolUses: () => {},
    },
  )
  return modes
}

describe('stream message handling composition', () => {
  test('injects the established connector-text compile feature', () => {
    const message = {
      type: 'stream_event',
      event: {
        type: 'content_block_start',
        index: 0,
        content_block: { type: 'connector_text', text: 'connector' },
      },
    }

    expect(collectWithComposition(message)).toEqual(collectWithCore(message))
  })

  test('preserves the compatibility facade identity', async () => {
    const legacy = await import('../utils/messages.js')

    expect(legacy.handleMessageFromStream).toBe(handleMessageFromStream)
  })
})
