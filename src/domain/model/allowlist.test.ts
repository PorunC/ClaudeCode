import { describe, expect, test } from 'bun:test'
import { resolveModelOverride } from './identity.js'
import {
  type ModelAllowlistDependencies,
  isModelAllowedByList,
} from './allowlist.js'

const aliases: Readonly<Record<string, string>> = {
  best: 'claude-opus-4-6',
  haiku: 'claude-haiku-4-5',
  opus: 'claude-opus-4-6',
  sonnet: 'claude-sonnet-4-6',
}
const families = new Set(['haiku', 'opus', 'sonnet'])
const overrides = {
  'claude-opus-4-6': 'arn:aws:bedrock:Exact',
}
const dependencies: ModelAllowlistDependencies = {
  isModelAlias: model => model in aliases,
  isModelFamilyAlias: model => families.has(model),
  resolveModelAlias: model => aliases[model] ?? model,
  resolveModelOverride: model => resolveModelOverride(model, overrides),
}

describe('model allowlist rules', () => {
  test('allows a missing list and rejects an empty list', () => {
    expect(isModelAllowedByList('anything', undefined, dependencies)).toBe(true)
    expect(isModelAllowedByList('anything', [], dependencies)).toBe(false)
  })

  test('supports family wildcards and family narrowing', () => {
    expect(
      isModelAllowedByList(
        'claude-opus-4-6-20260101',
        ['opus'],
        dependencies,
      ),
    ).toBe(true)
    expect(
      isModelAllowedByList('opus', ['opus', 'opus-4-5'], dependencies),
    ).toBe(false)
    expect(
      isModelAllowedByList(
        'claude-opus-4-5-20251101',
        ['opus', 'opus-4-5'],
        dependencies,
      ),
    ).toBe(true)
  })

  test('resolves aliases in both matching directions', () => {
    expect(
      isModelAllowedByList('best', ['claude-opus-4-6'], dependencies),
    ).toBe(true)
    expect(
      isModelAllowedByList('claude-opus-4-6', ['best'], dependencies),
    ).toBe(true)
  })

  test('resolves exact overrides before normalization', () => {
    expect(
      isModelAllowedByList(
        'arn:aws:bedrock:Exact',
        ['claude-opus-4-6'],
        dependencies,
      ),
    ).toBe(true)
    expect(
      isModelAllowedByList(
        'arn:aws:bedrock:exact',
        ['claude-opus-4-6'],
        dependencies,
      ),
    ).toBe(false)
  })

  test('matches version prefixes only at segment boundaries', () => {
    expect(
      isModelAllowedByList(
        'claude-opus-4-5-20251101',
        ['opus-4-5'],
        dependencies,
      ),
    ).toBe(true)
    expect(
      isModelAllowedByList(
        'claude-opus-4-50-20251101',
        ['opus-4-5'],
        dependencies,
      ),
    ).toBe(false)
  })
})
