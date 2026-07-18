import { describe, expect, test } from 'bun:test'
import {
  API_ERROR_MESSAGE_PREFIX,
  isMediaSizeError,
  parseMaxTokensContextOverflowError,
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

  test('parses legacy max_tokens context overflow responses', () => {
    expect(
      parseMaxTokensContextOverflowError({
        status: 400,
        message:
          'input length and `max_tokens` exceed context limit: 188059 + 20000 > 200000',
      }),
    ).toEqual({ inputTokens: 188059, maxTokens: 20000, contextLimit: 200000 })
    expect(
      parseMaxTokensContextOverflowError({ status: 400, message: 'other' }),
    ).toBeUndefined()
  })
})
