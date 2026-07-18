import { roughTokenCountEstimation } from '../../shared/text/tokenEstimation.js'

export type TokenBlockSerializer = (value: unknown) => string

type TokenCountableBlock = {
  type: string
  text?: string
  content?: unknown
  name?: string
  input?: unknown
  thinking?: string
  data?: string
  [key: string]: unknown
}

const MEDIA_TOKEN_ESTIMATE = 2000

/** Estimate serialized conversation content without depending on SDK types. */
export function roughTokenCountEstimationForContent(
  content: unknown,
  stringify: TokenBlockSerializer,
): number {
  if (!content) return 0
  if (typeof content === 'string') {
    return roughTokenCountEstimation(content)
  }

  let totalTokens = 0
  for (const block of content as Array<string | TokenCountableBlock>) {
    totalTokens += roughTokenCountEstimationForBlock(block, stringify)
  }
  return totalTokens
}

export function roughTokenCountEstimationForBlock(
  block: string | TokenCountableBlock,
  stringify: TokenBlockSerializer,
): number {
  if (typeof block === 'string') {
    return roughTokenCountEstimation(block)
  }
  if (block.type === 'text') {
    return roughTokenCountEstimation(block.text as string)
  }
  if (block.type === 'image' || block.type === 'document') {
    // Avoid estimating large base64 payloads by their serialized byte length.
    return MEDIA_TOKEN_ESTIMATE
  }
  if (block.type === 'tool_result') {
    return roughTokenCountEstimationForContent(block.content, stringify)
  }
  if (block.type === 'tool_use') {
    return roughTokenCountEstimation(
      (block.name as string) + stringify(block.input ?? {}),
    )
  }
  if (block.type === 'thinking') {
    return roughTokenCountEstimation(block.thinking as string)
  }
  if (block.type === 'redacted_thinking') {
    return roughTokenCountEstimation(block.data as string)
  }

  return roughTokenCountEstimation(stringify(block))
}
