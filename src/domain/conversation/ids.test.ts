import { describe, expect, test } from 'bun:test'
import {
  asAgentId,
  asSessionId,
  deriveShortMessageId,
  toAgentId,
} from './ids.js'

describe('conversation identifiers', () => {
  test('brands session and agent IDs without changing their values', () => {
    expect(asSessionId('session-1')).toBe('session-1')
    expect(asAgentId('agent-1')).toBe('agent-1')
  })

  test('accepts generated agent ID formats', () => {
    expect(toAgentId('a0123456789abcdef')).toBe('a0123456789abcdef')
    expect(toAgentId('aworker-0123456789abcdef')).toBe(
      'aworker-0123456789abcdef',
    )
  })

  test('rejects names and malformed agent IDs', () => {
    expect(toAgentId('worker')).toBeNull()
    expect(toAgentId('a0123456789abcde')).toBeNull()
    expect(toAgentId('a0123456789abcdeF')).toBeNull()
  })

  test('derives stable short IDs from the first ten UUID hex characters', () => {
    expect(
      deriveShortMessageId('12345678-1234-5678-9abc-def012345678'),
    ).toBe('zx2tc0')
    expect(
      deriveShortMessageId('12345678123456789abcdef012345678'),
    ).toBe('zx2tc0')
    expect(
      deriveShortMessageId('ffffffff-ffff-ffff-ffff-ffffffffffff'),
    ).toBe('e13wu1')
  })

  test('preserves permissive parsing for malformed legacy inputs', () => {
    expect(deriveShortMessageId('')).toBe('NaN')
    expect(deriveShortMessageId('not-a-uuid')).toBe('NaN')
    expect(deriveShortMessageId('1z23456789')).toBe('1')
  })

  test('preserves the legacy message facade identity', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.deriveShortMessageId).toBe(deriveShortMessageId)
  })
})
