export const API_ERROR_MESSAGE_PREFIX = 'API Error'

export function startsWithApiErrorPrefix(text: string): boolean {
  return (
    text.startsWith(API_ERROR_MESSAGE_PREFIX) ||
    text.startsWith(`Please run /login · ${API_ERROR_MESSAGE_PREFIX}`)
  )
}

export const PROMPT_TOO_LONG_ERROR_MESSAGE = 'Prompt is too long'

/** Parse actual and limit token counts from a prompt-too-long error string. */
export function parsePromptTooLongTokenCounts(rawMessage: string): {
  actualTokens: number | undefined
  limitTokens: number | undefined
} {
  const match = rawMessage.match(
    /prompt is too long[^0-9]*(\d+)\s*tokens?\s*>\s*(\d+)/i,
  )
  return {
    actualTokens: match ? parseInt(match[1]!, 10) : undefined,
    limitTokens: match ? parseInt(match[2]!, 10) : undefined,
  }
}

/** Return whether raw API text describes a recoverable media-size rejection. */
export function isMediaSizeError(raw: string): boolean {
  return (
    (raw.includes('image exceeds') && raw.includes('maximum')) ||
    (raw.includes('image dimensions exceed') && raw.includes('many-image')) ||
    /maximum of \d+ PDF pages/.test(raw)
  )
}

export type ContextOverflowErrorLike = {
  status?: number
  message?: string
}

export type MaxTokensContextOverflow = {
  inputTokens: number
  maxTokens: number
  contextLimit: number
}

/** Parse token counts from the legacy max_tokens context overflow response. */
export function parseMaxTokensContextOverflowError(
  error: ContextOverflowErrorLike,
): MaxTokensContextOverflow | undefined {
  if (error.status !== 400 || !error.message) {
    return undefined
  }

  if (
    !error.message.includes(
      'input length and `max_tokens` exceed context limit',
    )
  ) {
    return undefined
  }

  const match = error.message.match(
    /input length and `max_tokens` exceed context limit: (\d+) \+ (\d+) > (\d+)/,
  )
  if (!match || !match[1] || !match[2] || !match[3]) {
    return undefined
  }

  const inputTokens = parseInt(match[1], 10)
  const maxTokens = parseInt(match[2], 10)
  const contextLimit = parseInt(match[3], 10)
  if (isNaN(inputTokens) || isNaN(maxTokens) || isNaN(contextLimit)) {
    return undefined
  }

  return { inputTokens, maxTokens, contextLimit }
}
