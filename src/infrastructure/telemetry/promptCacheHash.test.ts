import { describe, expect, test } from 'bun:test'
import { hashPromptCacheValue } from './promptCacheHash.js'

describe('prompt-cache hash adapter', () => {
  test('serializes once and preserves numeric Bun hashes', () => {
    const order: string[] = []
    const result = hashPromptCacheValue(
      { value: 1 },
      value => {
        order.push(`serialize:${JSON.stringify(value)}`)
        return 'serialized'
      },
      {
        bunHash(value) {
          order.push(`bun:${value}`)
          return 123
        },
        fallbackHash(value) {
          order.push(`fallback:${value}`)
          return 456
        },
      },
    )

    expect(result).toBe(123)
    expect(order).toEqual(['serialize:{"value":1}', 'bun:serialized'])
  })

  test('masks bigint Bun hashes to 32 bits', () => {
    expect(
      hashPromptCacheValue('value', JSON.stringify, {
        bunHash: () => 0x1_0000_0001n,
        fallbackHash: () => 0,
      }),
    ).toBe(1)
  })

  test('uses the Node-compatible fallback when Bun is unavailable', () => {
    expect(
      hashPromptCacheValue('value', JSON.stringify, {
        fallbackHash: value => value.length,
      }),
    ).toBe(JSON.stringify('value').length)
  })
})
