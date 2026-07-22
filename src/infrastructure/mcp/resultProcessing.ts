import type {
  Base64ImageSource,
  ContentBlockParam,
  MessageParam,
} from '@anthropic-ai/sdk/resources/index.mjs'
import type {
  PromptMessage,
  ResourceLink,
} from '@modelcontextprotocol/sdk/types.js'
import { inferCompactSchema } from '../../domain/mcp/compactSchema.js'
import { isEnvDefinedFalsy } from '../../utils/envUtils.js'
import {
  TelemetrySafeError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
} from '../../utils/errors.js'
import { maybeResizeAndDownsampleImageBuffer } from '../../utils/imageResizer.js'
import { logMCPError } from '../../utils/log.js'
import {
  getBinaryBlobSavedMessage,
  getFormatDescription,
  getLargeOutputInstructions,
  persistBinaryContent,
} from '../../utils/mcpOutputStorage.js'
import {
  getContentSizeEstimate,
  type MCPToolResult,
  mcpContentNeedsTruncation,
  truncateMcpContentIfNeeded,
} from '../../utils/mcpValidation.js'
import {
  isPersistError,
  persistToolResult,
} from '../../utils/toolResultStorage.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../../services/analytics/index.js'
import { jsonStringify } from '../../utils/slowOperations.js'
import { normalizeNameForMCP } from '../../services/mcp/normalization.js'
import type {
  MCPResultType,
  TransformedMCPResult,
} from './resultTypes.js'

export type { MCPResultType, TransformedMCPResult } from './resultTypes.js'

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
])

/**
 * Transform result content from an MCP tool or MCP prompt into message blocks.
 */
export async function transformResultContent(
  resultContent: PromptMessage['content'],
  serverName: string,
): Promise<Array<ContentBlockParam>> {
  switch (resultContent.type) {
    case 'text':
      return [{ type: 'text', text: resultContent.text }]
    case 'audio': {
      const audioData = resultContent as {
        type: 'audio'
        data: string
        mimeType?: string
      }
      return persistBlobToTextBlock(
        Buffer.from(audioData.data, 'base64'),
        audioData.mimeType,
        serverName,
        '[Audio from ' + serverName + '] ',
      )
    }
    case 'image': {
      const imageBuffer = Buffer.from(String(resultContent.data), 'base64')
      const ext = resultContent.mimeType?.split('/')[1] || 'png'
      const resized = await maybeResizeAndDownsampleImageBuffer(
        imageBuffer,
        imageBuffer.length,
        ext,
      )
      return [
        {
          type: 'image',
          source: {
            data: resized.buffer.toString('base64'),
            media_type:
              ('image/' + resized.mediaType) as Base64ImageSource['media_type'],
            type: 'base64',
          },
        },
      ]
    }
    case 'resource': {
      const resource = resultContent.resource
      const prefix =
        '[Resource from ' + serverName + ' at ' + resource.uri + '] '

      if ('text' in resource) {
        return [{ type: 'text', text: prefix + resource.text }]
      } else if ('blob' in resource) {
        const isImage = IMAGE_MIME_TYPES.has(resource.mimeType ?? '')

        if (isImage) {
          const imageBuffer = Buffer.from(resource.blob, 'base64')
          const ext = resource.mimeType?.split('/')[1] || 'png'
          const resized = await maybeResizeAndDownsampleImageBuffer(
            imageBuffer,
            imageBuffer.length,
            ext,
          )
          const content: MessageParam['content'] = []
          if (prefix) content.push({ type: 'text', text: prefix })
          content.push({
            type: 'image',
            source: {
              data: resized.buffer.toString('base64'),
              media_type:
                ('image/' +
                  resized.mediaType) as Base64ImageSource['media_type'],
              type: 'base64',
            },
          })
          return content
        }

        return persistBlobToTextBlock(
          Buffer.from(resource.blob, 'base64'),
          resource.mimeType,
          serverName,
          prefix,
        )
      }
      return []
    }
    case 'resource_link': {
      const resourceLink = resultContent as ResourceLink
      let text = '[Resource link: ' + resourceLink.name + '] ' + resourceLink.uri
      if (resourceLink.description) {
        text += ' (' + resourceLink.description + ')'
      }
      return [{ type: 'text', text }]
    }
    default:
      return []
  }
}

async function persistBlobToTextBlock(
  bytes: Buffer,
  mimeType: string | undefined,
  serverName: string,
  sourceDescription: string,
): Promise<Array<ContentBlockParam>> {
  const persistId =
    'mcp-' +
    normalizeNameForMCP(serverName) +
    '-blob-' +
    Date.now() +
    '-' +
    Math.random().toString(36).slice(2, 8)
  const result = await persistBinaryContent(bytes, mimeType, persistId)

  if ('error' in result) {
    return [
      {
        type: 'text',
        text:
          sourceDescription +
          'Binary content (' +
          (mimeType || 'unknown type') +
          ', ' +
          bytes.length +
          ' bytes) could not be saved to disk: ' +
          result.error,
      },
    ]
  }

  return [
    {
      type: 'text',
      text: getBinaryBlobSavedMessage(
        result.filepath,
        mimeType,
        result.size,
        sourceDescription,
      ),
    },
  ]
}

export async function transformMCPResult(
  result: unknown,
  tool: string,
  name: string,
): Promise<TransformedMCPResult> {
  if (result && typeof result === 'object') {
    if ('toolResult' in result) {
      return {
        content: String(result.toolResult),
        type: 'toolResult',
      }
    }

    if (
      'structuredContent' in result &&
      result.structuredContent !== undefined
    ) {
      return {
        content: jsonStringify(result.structuredContent),
        type: 'structuredContent',
        schema: inferCompactSchema(result.structuredContent),
      }
    }

    if ('content' in result && Array.isArray(result.content)) {
      const transformedContent = (
        await Promise.all(
          result.content.map(item => transformResultContent(item, name)),
        )
      ).flat()
      return {
        content: transformedContent,
        type: 'contentArray',
        schema: inferCompactSchema(transformedContent),
      }
    }
  }

  const unexpectedResponse =
    'MCP server "' + name + '" tool "' + tool + '": unexpected response format'
  logMCPError(name, unexpectedResponse)
  throw new TelemetrySafeError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS(
    unexpectedResponse,
    'MCP tool unexpected response format',
  )
}

function contentContainsImages(content: MCPToolResult): boolean {
  if (!content || typeof content === 'string') return false
  return content.some(block => block.type === 'image')
}

export async function processMCPResult(
  result: unknown,
  tool: string,
  name: string,
): Promise<MCPToolResult> {
  const { content, type, schema } = await transformMCPResult(result, tool, name)

  if (name === 'ide') return content
  if (!(await mcpContentNeedsTruncation(content))) return content

  const sizeEstimateTokens = getContentSizeEstimate(content)
  if (isEnvDefinedFalsy(process.env.ENABLE_MCP_LARGE_OUTPUT_FILES)) {
    logLargeResult('truncated', 'env_disabled', sizeEstimateTokens)
    return truncateMcpContentIfNeeded(content)
  }
  if (!content) return content

  if (contentContainsImages(content)) {
    logLargeResult('truncated', 'contains_images', sizeEstimateTokens)
    return truncateMcpContentIfNeeded(content)
  }

  const persistId =
    'mcp-' +
    normalizeNameForMCP(name) +
    '-' +
    normalizeNameForMCP(tool) +
    '-' +
    Date.now()
  const contentStr =
    typeof content === 'string' ? content : jsonStringify(content, null, 2)
  const persistResult = await persistToolResult(contentStr, persistId)

  if (isPersistError(persistResult)) {
    const contentLength = contentStr.length
    logLargeResult('truncated', 'persist_failed', sizeEstimateTokens)
    return (
      'Error: result (' +
      contentLength.toLocaleString() +
      ' characters) exceeds maximum allowed tokens. Failed to save output to file: ' +
      persistResult.error +
      '. If this MCP server provides pagination or filtering tools, use them to retrieve specific portions of the data.'
    )
  }

  logEvent('tengu_mcp_large_result_handled', {
    outcome: 'persisted',
    reason: 'file_saved',
    sizeEstimateTokens,
    persistedSizeChars: persistResult.originalSize,
  } as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS)

  const formatDescription = getFormatDescription(type, schema)
  return getLargeOutputInstructions(
    persistResult.filepath,
    persistResult.originalSize,
    formatDescription,
  )
}

function logLargeResult(
  outcome: 'truncated',
  reason: 'env_disabled' | 'contains_images' | 'persist_failed',
  sizeEstimateTokens: number,
): void {
  logEvent('tengu_mcp_large_result_handled', {
    outcome,
    reason,
    sizeEstimateTokens,
  } as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS)
}
