import type {
  BetaMessage,
} from '@anthropic-ai/sdk/resources/beta/messages/messages.mjs'
import isObject from 'lodash-es/isObject.js'
import type { AgentId } from '../../domain/conversation/ids.js'

export type ApiResponseContentRuntime<Tool, ToolCollection> = Readonly<{
  parseJSON(input: string): unknown
  findToolByName(tools: ToolCollection, name: string): Tool | undefined
  normalizeToolInput(
    tool: Tool,
    input: Record<string, unknown>,
    agentId?: AgentId,
  ): unknown
  reportToolInputParseFailure(toolName: string, input: string): void
  reportToolInputNormalizationError(error: unknown): void
  reportWhitespaceResponse(length: number): void
}>

/** Normalize API response blocks before execution and persistence consume them. */
export function normalizeContentFromAPI<Tool, ToolCollection>(
  runtime: ApiResponseContentRuntime<Tool, ToolCollection>,
  contentBlocks: BetaMessage['content'],
  tools: ToolCollection,
  agentId?: AgentId,
): BetaMessage['content'] {
  if (!contentBlocks) return []

  return contentBlocks.map(contentBlock => {
    switch (contentBlock.type) {
      case 'tool_use': {
        if (
          typeof contentBlock.input !== 'string' &&
          !isObject(contentBlock.input)
        ) {
          throw new Error('Tool use input must be a string or object')
        }

        let normalizedInput: unknown
        if (typeof contentBlock.input === 'string') {
          // Fine-grained streaming returns JSON as a string. Parse the top
          // level once: an empty top-level value becomes {}, while nested
          // string values remain untouched. Some nested fields can still be
          // stringified and may require a separate recursive correction.
          const parsed = runtime.parseJSON(contentBlock.input)
          if (parsed === null && contentBlock.input.length > 0) {
            runtime.reportToolInputParseFailure(
              contentBlock.name,
              contentBlock.input,
            )
          }
          normalizedInput = parsed ?? {}
        } else {
          normalizedInput = contentBlock.input
        }

        if (typeof normalizedInput === 'object' && normalizedInput !== null) {
          const tool = runtime.findToolByName(tools, contentBlock.name)
          if (tool) {
            try {
              normalizedInput = runtime.normalizeToolInput(
                tool,
                normalizedInput as Record<string, unknown>,
                agentId,
              )
            } catch (error) {
              runtime.reportToolInputNormalizationError(error)
            }
          }
        }

        return { ...contentBlock, input: normalizedInput }
      }
      case 'text':
        if (contentBlock.text.trim().length === 0) {
          runtime.reportWhitespaceResponse(contentBlock.text.length)
        }
        // Preserve exact text content for prompt caching. Display handles empty
        // blocks without altering the API response stored in the transcript.
        return contentBlock
      case 'code_execution_tool_result':
      case 'mcp_tool_use':
      case 'mcp_tool_result':
      case 'container_upload':
        return contentBlock
      case 'server_tool_use':
        if (typeof contentBlock.input === 'string') {
          return {
            ...contentBlock,
            input: (runtime.parseJSON(contentBlock.input) ?? {}) as Record<
              string,
              unknown
            >,
          }
        }
        return contentBlock
      default:
        return contentBlock
    }
  })
}
