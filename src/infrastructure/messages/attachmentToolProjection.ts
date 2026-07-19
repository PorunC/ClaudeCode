import type {
  ContentBlockParam,
  ToolResultBlockParam,
} from '@anthropic-ai/sdk/resources/index.mjs'
import type { UserMessage } from '../../types/message.js'
import { createUserMessage } from './createUserMessage.js'

export type AttachmentToolResultMapper<Output> = Readonly<{
  name: string
  mapToolResultToToolResultBlockParam(
    output: Output,
    toolUseID: string,
  ): ToolResultBlockParam
}>

export type AttachmentProjectionStringify = (value: unknown) => string

/** Project a concrete Tool result into the model-only attachment message. */
export function createToolResultMessage<Output>(
  tool: AttachmentToolResultMapper<Output>,
  toolUseResult: Output,
  stringify: AttachmentProjectionStringify,
): UserMessage {
  try {
    const result = tool.mapToolResultToToolResultBlockParam(toolUseResult, '1')

    if (
      Array.isArray(result.content) &&
      result.content.some(block => block.type === 'image')
    ) {
      return createUserMessage({
        content: result.content as ContentBlockParam[],
        isMeta: true,
      })
    }

    // Preserve raw string results: JSON encoding would escape every newline.
    const content =
      typeof result.content === 'string'
        ? result.content
        : stringify(result.content)
    return createUserMessage({
      content: `Result of calling the ${tool.name} tool:\n${content}`,
      isMeta: true,
    })
  } catch {
    return createUserMessage({
      content: `Result of calling the ${tool.name} tool: Error`,
      isMeta: true,
    })
  }
}

/** Project a synthetic attachment Tool invocation into model-only context. */
export function createToolUseMessage(
  toolName: string,
  input: Readonly<Record<string, string | number>>,
  stringify: AttachmentProjectionStringify,
): UserMessage {
  return createUserMessage({
    content: `Called the ${toolName} tool with the following input: ${stringify(input)}`,
    isMeta: true,
  })
}
