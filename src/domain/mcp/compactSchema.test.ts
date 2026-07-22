import { describe, expect, test } from 'bun:test'
import { inferCompactSchema } from './compactSchema.js'

describe('MCP compact schema projection', () => {
  test('projects primitive, array, and nested object shapes', () => {
    expect(inferCompactSchema(null)).toBe('null')
    expect(inferCompactSchema([1, 2])).toBe('[number]')
    expect(
      inferCompactSchema({
        title: 'result',
        items: [{ id: 1, tags: ['a'] }],
      }),
    ).toBe('{title: string, items: [{...}]}')
  })

  test('caps nested object depth and object keys', () => {
    expect(
      inferCompactSchema({
        outer: { middle: { inner: { value: true } } },
      }),
    ).toBe('{outer: {middle: {...}}}')

    const value = Object.fromEntries(
      Array.from({ length: 11 }, (_, index) => ['key' + index, index]),
    )
    expect(inferCompactSchema(value)).toBe(
      '{key0: number, key1: number, key2: number, key3: number, key4: number, key5: number, key6: number, key7: number, key8: number, key9: number, ...}',
    )
  })

  test('preserves the explicit depth boundary', () => {
    expect(inferCompactSchema({ nested: { value: 1 } }, 0)).toBe('{...}')
    expect(inferCompactSchema([], 0)).toBe('[]')
  })

  test('preserves the legacy MCP client facade identity', async () => {
    const legacy = await import('../../services/mcp/client.js')
    expect(legacy.inferCompactSchema).toBe(inferCompactSchema)
  })
})
