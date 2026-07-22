import { describe, expect, test } from 'bun:test'
import {
  isInteractiveRemoteControlThinkingEnabled,
  resolveMaxThinkingTokensConfig,
} from './maxThinkingTokens.js'

describe('maximum thinking tokens domain transition', () => {
  test('clears the explicit config for null', () => {
    expect(resolveMaxThinkingTokensConfig(null)).toBeUndefined()
  })

  test('disables thinking for zero including negative zero', () => {
    expect(resolveMaxThinkingTokensConfig(0)).toEqual({ type: 'disabled' })
    expect(resolveMaxThinkingTokensConfig(-0)).toEqual({ type: 'disabled' })
  })

  test('preserves every nonzero token budget', () => {
    expect(resolveMaxThinkingTokensConfig(12_000)).toEqual({
      type: 'enabled',
      budgetTokens: 12_000,
    })
    expect(resolveMaxThinkingTokensConfig(-1)).toEqual({
      type: 'enabled',
      budgetTokens: -1,
    })
  })

  test('disables only null for the interactive remote-control state', () => {
    expect(isInteractiveRemoteControlThinkingEnabled(null)).toBeFalse()
    expect(isInteractiveRemoteControlThinkingEnabled(0)).toBeTrue()
    expect(isInteractiveRemoteControlThinkingEnabled(-0)).toBeTrue()
    expect(isInteractiveRemoteControlThinkingEnabled(4_000)).toBeTrue()
    expect(isInteractiveRemoteControlThinkingEnabled(-1)).toBeTrue()
  })

  test('has no runtime, SDK, or side-effect dependencies', async () => {
    const source = await Bun.file(
      new URL('./maxThinkingTokens.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@anthropic-ai')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
  })
})
