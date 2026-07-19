import { describe, expect, test } from 'bun:test'
import type { ToolResultBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import {
  createToolResultMessage,
  createToolUseMessage,
  type AttachmentToolResultMapper,
} from './attachmentToolProjection.js'

function messageContent(
  message: ReturnType<typeof createToolUseMessage>,
): unknown {
  return message.message.content
}

function createMapper<Output>(
  map: (output: Output, toolUseID: string) => ToolResultBlockParam,
): AttachmentToolResultMapper<Output> {
  return {
    name: 'ReadX',
    mapToolResultToToolResultBlockParam: map,
  }
}

describe('attachment Tool projection', () => {
  test('serializes synthetic Tool inputs with the supplied policy', () => {
    const inputs: unknown[] = []
    const message = createToolUseMessage(
      'BashX',
      { command: 'ls /tmp', description: 'Lists files' },
      value => {
        inputs.push(value)
        return 'serialized-input'
      },
    )

    expect(message.isMeta).toBe(true)
    expect(messageContent(message)).toBe(
      'Called the BashX tool with the following input: serialized-input',
    )
    expect(inputs).toEqual([
      { command: 'ls /tmp', description: 'Lists files' },
    ])
  })

  test('preserves raw string results and the synthetic Tool use id', () => {
    const calls: Array<[string, string]> = []
    const message = createToolResultMessage(
      createMapper((output: string, toolUseID) => {
        calls.push([output, toolUseID])
        return {
          type: 'tool_result',
          tool_use_id: toolUseID,
          content: 'first\nsecond',
        }
      }),
      'result',
      () => {
        throw new Error('string results must not be serialized')
      },
    )

    expect(message.isMeta).toBe(true)
    expect(messageContent(message)).toBe(
      'Result of calling the ReadX tool:\nfirst\nsecond',
    )
    expect(calls).toEqual([['result', '1']])
  })

  test('serializes structured results through the supplied policy', () => {
    const values: unknown[] = []
    const message = createToolResultMessage(
      createMapper(() => ({
        type: 'tool_result',
        tool_use_id: '1',
        content: [{ type: 'text', text: 'structured' }],
      })),
      undefined,
      value => {
        values.push(value)
        return 'serialized-result'
      },
    )

    expect(messageContent(message)).toBe(
      'Result of calling the ReadX tool:\nserialized-result',
    )
    expect(values).toEqual([[{ type: 'text', text: 'structured' }]])
  })

  test('preserves mixed image content blocks without serializing them', () => {
    const content: ToolResultBlockParam['content'] = [
      { type: 'text', text: 'caption' },
      {
        type: 'image',
        source: {
          type: 'base64',
          media_type: 'image/png',
          data: 'image-data',
        },
      },
    ]
    const message = createToolResultMessage(
      createMapper(() => ({
        type: 'tool_result',
        tool_use_id: '1',
        content,
      })),
      undefined,
      () => {
        throw new Error('image results must not be serialized')
      },
    )

    expect(messageContent(message)).toEqual(content)
  })

  test('converts mapper and serialization failures to the legacy error text', () => {
    const mapperFailure = createToolResultMessage(
      createMapper(() => {
        throw new Error('mapping failed')
      }),
      undefined,
      value => JSON.stringify(value) ?? '',
    )
    const serializationFailure = createToolResultMessage(
      createMapper(() => ({
        type: 'tool_result',
        tool_use_id: '1',
        content: [{ type: 'text', text: 'structured' }],
      })),
      undefined,
      () => {
        throw new Error('serialization failed')
      },
    )

    expect(messageContent(mapperFailure)).toBe(
      'Result of calling the ReadX tool: Error',
    )
    expect(messageContent(serializationFailure)).toBe(
      'Result of calling the ReadX tool: Error',
    )
  })
})
