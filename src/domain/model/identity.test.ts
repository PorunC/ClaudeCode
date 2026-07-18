import { describe, expect, test } from 'bun:test'
import {
  firstPartyNameToCanonical,
  resolveModelOverride,
  SYNTHETIC_MODEL,
} from './identity.js'

describe('model identity rules', () => {
  test('keeps the local synthetic model marker stable', () => {
    expect(SYNTHETIC_MODEL).toBe('<synthetic>')
  })

  test('canonicalizes first-party and provider-qualified model IDs', () => {
    expect(firstPartyNameToCanonical('claude-opus-4-6-20260101')).toBe(
      'claude-opus-4-6',
    )
    expect(
      firstPartyNameToCanonical(
        'US.ANTHROPIC.CLAUDE-3-5-HAIKU-20241022-V1:0',
      ),
    ).toBe('claude-3-5-haiku')
    expect(firstPartyNameToCanonical('custom-deployment')).toBe(
      'custom-deployment',
    )
  })

  test('matches more specific Claude 4 versions before their families', () => {
    expect(firstPartyNameToCanonical('claude-opus-4-5-20251101')).toBe(
      'claude-opus-4-5',
    )
    expect(firstPartyNameToCanonical('claude-sonnet-4-6')).toBe(
      'claude-sonnet-4-6',
    )
  })

  test('resolves configured override values with exact matching', () => {
    const overrides = {
      'claude-opus-4-6': 'arn:aws:bedrock:Exact',
    }

    expect(resolveModelOverride('arn:aws:bedrock:Exact', overrides)).toBe(
      'claude-opus-4-6',
    )
    expect(resolveModelOverride('arn:aws:bedrock:exact', overrides)).toBe(
      'arn:aws:bedrock:exact',
    )
    expect(resolveModelOverride('claude-sonnet-4-6', undefined)).toBe(
      'claude-sonnet-4-6',
    )
  })
})
