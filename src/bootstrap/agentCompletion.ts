import {
  finalizeAgentTool as finalizeAgentToolApplication,
  type AgentCompletionMetadata,
  type AgentCompletionResult,
} from '../application/agents/finalizeAgentTool.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'

/** Bind Agent completion telemetry and time to the Application use case. */
export function finalizeAgentTool(
  agentMessages: Parameters<typeof finalizeAgentToolApplication>[1],
  agentId: string,
  metadata: AgentCompletionMetadata,
): AgentCompletionResult<unknown> {
  return finalizeAgentToolApplication(
    {
      now: Date.now,
      recordCompletion: event => {
        logEvent('tengu_agent_tool_completed', {
          agent_type:
            event.agentType as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
          model:
            event.model as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
          prompt_char_count: event.promptCharCount,
          response_char_count: event.responseCharCount,
          assistant_message_count: event.assistantMessageCount,
          total_tool_uses: event.totalToolUses,
          duration_ms: event.durationMs,
          total_tokens: event.totalTokens,
          is_built_in_agent: event.isBuiltInAgent,
          is_async: event.isAsync,
        })
      },
      recordCacheEviction: requestId => {
        logEvent('tengu_cache_eviction_hint', {
          scope:
            'subagent_end' as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
          last_request_id:
            requestId as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
        })
      },
    },
    agentMessages,
    agentId,
    metadata,
  )
}
