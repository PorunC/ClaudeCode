import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import { stripSignatureBlocks } from './signatureBlocks.js'

function assistant(
  id: string,
  content: Array<Record<string, unknown> & { type: string }>,
): Message {
  return {
    type: 'assistant',
    uuid: id,
    message: { content },
  } as Message
}

describe('signature block rules', () => {
  test('always strips thinking signatures and preserves other content', () => {
    const user = {
      type: 'user',
      uuid: 'user',
      message: { content: 'hello' },
    } as Message
    const source = assistant('assistant', [
      { type: 'thinking', thinking: 'hidden', signature: 'signature' },
      { type: 'redacted_thinking', data: 'encrypted' },
      { type: 'text', text: 'visible' },
      { type: 'connector_text', text: 'connector', signature: 'connector' },
      { type: 'tool_use', id: 'tool', name: 'Bash', input: {} },
    ])

    expect(stripSignatureBlocks([user, source], false)).toEqual([
      user,
      assistant('assistant', [
        { type: 'text', text: 'visible' },
        { type: 'connector_text', text: 'connector', signature: 'connector' },
        { type: 'tool_use', id: 'tool', name: 'Bash', input: {} },
      ]),
    ])
  })

  test('preserves the restored connector predicate when enabled', () => {
    const source = assistant('assistant', [
      { type: 'text', text: 'visible' },
      { type: 'connector_text', text: 'connector', signature: 'connector' },
      { type: 'tool_use', id: 'tool', name: 'Bash', input: {} },
    ])

    expect(stripSignatureBlocks([source], true)).toEqual([
      assistant('assistant', [
        { type: 'tool_use', id: 'tool', name: 'Bash', input: {} },
      ]),
    ])
  })

  test('returns the original array when no signature block changes', () => {
    const source = assistant('assistant', [
      { type: 'tool_use', id: 'tool', name: 'Bash', input: {} },
    ])
    const messages = [source]

    const result = stripSignatureBlocks(messages, false)

    expect(result).toBe(messages)
    expect(result[0]).toBe(source)
  })

  test('retains an empty assistant message after stripping thinking-only content', () => {
    const source = assistant('assistant', [
      { type: 'thinking', thinking: 'hidden', signature: 'signature' },
    ])

    expect(stripSignatureBlocks([source], false)).toEqual([
      assistant('assistant', []),
    ])
  })

  test('preserves malformed assistant failure semantics', () => {
    expect(() =>
      stripSignatureBlocks([{ type: 'assistant' } as Message], false),
    ).toThrow()
  })
})
