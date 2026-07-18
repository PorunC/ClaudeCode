import { describe, expect, test } from 'bun:test'
import {
  removeToolTokenCountOverhead,
  TOOL_TOKEN_COUNT_OVERHEAD,
} from './tokenCounting.js'

describe('tool token counting rules', () => {
  test('preserves the established fixed API overhead', () => {
    expect(TOOL_TOKEN_COUNT_OVERHEAD).toBe(500)
    expect(removeToolTokenCountOverhead(900)).toBe(400)
  })

  test('clamps counts below the shared overhead to zero', () => {
    expect(removeToolTokenCountOverhead(500)).toBe(0)
    expect(removeToolTokenCountOverhead(100)).toBe(0)
  })
})
