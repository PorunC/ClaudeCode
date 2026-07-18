import { describe, expect, test } from 'bun:test'
import { roughTokenCountEstimation } from '../../shared/text/tokenEstimation.js'
import {
  roughTokenCountEstimationForBlock,
  roughTokenCountEstimationForContent,
} from './roughTokenEstimation.js'

describe('conversation rough token estimation rules', () => {
  test('estimates strings, text, thinking, and nested tool results', () => {
    const content = [
      { type: 'text', text: '12345678' },
      { type: 'thinking', thinking: '1234' },
      { type: 'redacted_thinking', data: '12345678' },
      {
        type: 'tool_result',
        content: [{ type: 'text', text: '123456789012' }],
      },
    ]

    expect(roughTokenCountEstimationForContent(content, JSON.stringify)).toBe(
      2 + 1 + 2 + 3,
    )
    expect(
      roughTokenCountEstimationForContent('12345678', JSON.stringify),
    ).toBe(2)
    expect(roughTokenCountEstimationForContent('', JSON.stringify)).toBe(0)
  })

  test('uses a fixed media estimate instead of serializing base64 data', () => {
    const stringify = () => {
      throw new Error('media blocks must not be serialized')
    }

    expect(
      roughTokenCountEstimationForBlock(
        { type: 'image', source: { data: 'x'.repeat(100_000) } },
        stringify,
      ),
    ).toBe(2000)
    expect(
      roughTokenCountEstimationForBlock(
        { type: 'document', source: { data: 'x'.repeat(100_000) } },
        stringify,
      ),
    ).toBe(2000)
  })

  test('serializes tool inputs and unknown protocol blocks exactly once', () => {
    const values: unknown[] = []
    const stringify = (value: unknown) => {
      values.push(value)
      return JSON.stringify(value)
    }
    const input = { path: 'file.ts' }
    const unknownBlock = {
      type: 'server_tool_use',
      id: 'tool-1',
      input: { query: 'value' },
    }

    expect(
      roughTokenCountEstimationForBlock(
        { type: 'tool_use', name: 'Read', input },
        stringify,
      ),
    ).toBe(roughTokenCountEstimation(`Read${JSON.stringify(input)}`))
    expect(
      roughTokenCountEstimationForBlock(unknownBlock, stringify),
    ).toBe(roughTokenCountEstimation(JSON.stringify(unknownBlock)))
    expect(values).toEqual([input, unknownBlock])
  })
})
