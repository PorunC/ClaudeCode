import { describe, expect, test } from 'bun:test'
import {
  mergeExtraBodyOptions,
  parseExtraBodyParams,
} from './requestBody.js'

describe('API extra request body infrastructure', () => {
  test('clones cached parsed objects before merging request options', () => {
    const cached = {
      custom: { enabled: true },
      anthropic_beta: ['existing-beta'],
    }
    const parsed = parseExtraBodyParams('cached', () => cached)
    const result = mergeExtraBodyOptions(
      parsed.body,
      ['existing-beta', 'new-beta'],
      true,
    )

    expect(parsed.body).not.toBe(cached)
    expect(result).toEqual({
      custom: { enabled: true },
      anthropic_beta: ['existing-beta', 'new-beta'],
      anti_distillation: ['fake_tools'],
    })
    expect(cached).toEqual({
      custom: { enabled: true },
      anthropic_beta: ['existing-beta'],
    })
  })

  test('reports non-object and thrown parser failures', () => {
    expect(parseExtraBodyParams('[]', () => [])).toEqual({
      body: {},
      diagnostic: { kind: 'invalid-object', value: '[]' },
    })

    const error = new Error('invalid JSON')
    expect(
      parseExtraBodyParams('{', () => {
        throw error
      }),
    ).toEqual({
      body: {},
      diagnostic: { kind: 'parse-error', error },
    })
  })

  test('replaces non-array beta input and preserves the supplied array', () => {
    const betaHeaders = ['bedrock-beta']
    const result = mergeExtraBodyOptions(
      { anthropic_beta: 'invalid' },
      betaHeaders,
      false,
    )

    expect(result).toEqual({ anthropic_beta: ['bedrock-beta'] })
    expect(result.anthropic_beta).toBe(betaHeaders)
  })
})
