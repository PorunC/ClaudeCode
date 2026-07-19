import type {
  BetaMessage,
} from '@anthropic-ai/sdk/resources/beta/messages/messages.mjs'
import type { AgentId } from '../domain/conversation/ids.js'
import {
  normalizeContentFromAPI as normalizeContentFromAPICore,
  type ApiResponseContentRuntime,
} from '../infrastructure/messages/apiResponseContent.js'
import { logEvent } from '../services/analytics/index.js'
import { sanitizeToolNameForAnalytics } from '../services/analytics/metadata.js'
import {
  findToolByName,
  type Tool,
  type Tools,
} from '../Tool.js'
import {
  normalizeToolInput as normalizeToolInputCore,
} from '../infrastructure/tools/toolInputNormalization.js'
import { logForDebugging } from '../utils/debug.js'
import { safeParseJSON } from '../utils/json.js'
import { logError } from '../utils/log.js'

const apiResponseContentRuntime: ApiResponseContentRuntime<Tool, Tools> =
  Object.freeze({
    parseJSON: safeParseJSON,
    findToolByName,
    normalizeToolInput(tool, input, agentId) {
      return normalizeToolInputCore(tool, input, agentId)
    },
    reportToolInputParseFailure(toolName, input) {
      // The raw prefix is debug-only because no PII-tagged event column exists.
      logEvent('tengu_tool_input_json_parse_fail', {
        toolName: sanitizeToolNameForAnalytics(toolName),
        inputLen: input.length,
      })
      if (process.env.USER_TYPE === 'ant') {
        logForDebugging(`tool input JSON parse fail: ${input.slice(0, 200)}`, {
          level: 'warn',
        })
      }
    },
    reportToolInputNormalizationError(error) {
      logError(new Error('Error normalizing tool input: ' + error))
    },
    reportWhitespaceResponse(length) {
      logEvent('tengu_model_whitespace_response', { length })
    },
  })

export function normalizeContentFromAPI(
  contentBlocks: BetaMessage['content'],
  tools: Tools,
  agentId?: AgentId,
): BetaMessage['content'] {
  return normalizeContentFromAPICore(
    apiResponseContentRuntime,
    contentBlocks,
    tools,
    agentId,
  )
}
