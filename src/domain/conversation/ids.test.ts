import { describe, expect, test } from 'bun:test'
import { asAgentId, asSessionId, toAgentId } from './ids.js'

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
})
