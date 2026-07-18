import { describe, expect, test } from 'bun:test'
import {
  API_ERROR_MESSAGE_PREFIX,
  isMediaSizeError,
  parsePromptTooLongTokenCounts,
  PROMPT_TOO_LONG_ERROR_MESSAGE,
  startsWithApiErrorPrefix,
} from './apiErrorRules.js'

describe('API error text rules', () => {
  test('recognizes API error prefixes', () => {
    expect(startsWithApiErrorPrefix(API_ERROR_MESSAGE_PREFIX)).toBe(true)
    expect(startsWithApiErrorPrefix('Please run /login · API Error: denied')).toBe(
      true,
    )
    expect(startsWithApiErrorPrefix('unrelated')).toBe(false)
  })

  test('parses prompt-too-long token counts', () => {
    expect(
      parsePromptTooLongTokenCounts(
        `${PROMPT_TOO_LONG_ERROR_MESSAGE}: 137500 tokens > 135000 maximum`,
      ),
    ).toEqual({ actualTokens: 137500, limitTokens: 135000 })
    expect(parsePromptTooLongTokenCounts('not a token error')).toEqual({
      actualTokens: undefined,
      limitTokens: undefined,
    })
  })

  test('recognizes recoverable media-size messages', () => {
    expect(isMediaSizeError('image exceeds maximum size')).toBe(true)
    expect(isMediaSizeError('maximum of 100 PDF pages')).toBe(true)
    expect(isMediaSizeError('authentication failed')).toBe(false)
  })
})
