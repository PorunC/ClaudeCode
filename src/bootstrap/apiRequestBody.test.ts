import { afterEach, describe, expect, test } from 'bun:test'
import { getExtraBodyParams } from './apiRequestBody.js'

const originalExtraBody = process.env.CLAUDE_CODE_EXTRA_BODY
const originalEntrypoint = process.env.CLAUDE_CODE_ENTRYPOINT

afterEach(() => {
  if (originalExtraBody === undefined) {
    delete process.env.CLAUDE_CODE_EXTRA_BODY
  } else {
    process.env.CLAUDE_CODE_EXTRA_BODY = originalExtraBody
  }
  if (originalEntrypoint === undefined) {
    delete process.env.CLAUDE_CODE_ENTRYPOINT
  } else {
    process.env.CLAUDE_CODE_ENTRYPOINT = originalEntrypoint
  }
})

describe('API request body composition', () => {
  test('combines environment JSON with deduplicated beta headers', () => {
    process.env.CLAUDE_CODE_ENTRYPOINT = 'sdk'
    process.env.CLAUDE_CODE_EXTRA_BODY = JSON.stringify({
      custom: true,
      anthropic_beta: ['existing-beta'],
    })

    expect(getExtraBodyParams(['existing-beta', 'new-beta'])).toEqual({
      custom: true,
      anthropic_beta: ['existing-beta', 'new-beta'],
    })
  })

  test('preserves the Claude API compatibility facade identity', async () => {
    const legacy = await import('../services/api/claude.js')

    expect(legacy.getExtraBodyParams).toBe(getExtraBodyParams)
  })
})
