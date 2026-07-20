import type { ToolPermissionContext, Tools, ToolUseContext } from '../Tool.js'
import type {
  AgentDefinition,
  AgentDefinitionsResult,
} from '../tools/AgentTool/loadAgentsDir.js'
import type { Message } from '../types/message.js'
import { getSkillToolCommands } from '../commands.js'
import {
  analyzeContextUsage as analyzeContextUsageCore,
  type ContextData,
} from './contextUsageAnalysis.js'

export {
  countMcpToolTokens,
  countToolDefinitionTokens,
  TOOL_TOKEN_COUNT_OVERHEAD,
  type ContextData,
  type DeferredBuiltinTool,
  type SystemPromptSectionDetail,
  type SystemToolDetail,
} from './contextUsageAnalysis.js'

export function analyzeContextUsage(
  messages: Message[],
  model: string,
  getToolPermissionContext: () => Promise<ToolPermissionContext>,
  tools: Tools,
  agentDefinitions: AgentDefinitionsResult,
  terminalWidth?: number,
  toolUseContext?: Pick<ToolUseContext, 'options'>,
  mainThreadAgentDefinition?: AgentDefinition,
  originalMessages?: Message[],
): Promise<ContextData> {
  return analyzeContextUsageCore(
    messages,
    model,
    getToolPermissionContext,
    tools,
    agentDefinitions,
    { getSkillToolCommands },
    terminalWidth,
    toolUseContext,
    mainThreadAgentDefinition,
    originalMessages,
  )
}
