import { feature } from 'bun:bundle'
import { describe, expect, test } from 'bun:test'
import { stripSignatureBlocks as stripSignatureBlocksCore } from '../domain/conversation/signatureBlocks.js'
import type { Message } from '../types/message.js'
import { stripSignatureBlocks } from './signatureBlocks.js'

describe('signature block composition', () => {
  test('injects the established CONNECTOR_TEXT compile feature', () => {
    const messages = [
      {
        type: 'assistant',
        message: {
          content: [
            { type: 'thinking', thinking: 'hidden', signature: 'signature' },
            { type: 'text', text: 'visible' },
            { type: 'tool_use', id: 'tool', name: 'Bash', input: {} },
          ],
        },
      } as Message,
    ]

    expect(stripSignatureBlocks(messages)).toEqual(
      stripSignatureBlocksCore(
        messages,
        feature('CONNECTOR_TEXT') ? true : false,
      ),
    )
  })

  test('preserves the legacy message facade identity', async () => {
    const legacy = await import('../utils/messages.js')

    expect(legacy.stripSignatureBlocks).toBe(stripSignatureBlocks)
  })
})
