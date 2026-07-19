import { areExplorePlanAgentsEnabled } from '../tools/AgentTool/builtInAgents.js'
import {
  EXPLORE_AGENT_TYPE,
  PLAN_AGENT_TYPE,
} from '../tools/AgentTool/constants.js'
import { ASK_USER_QUESTION_TOOL_NAME } from '../tools/AskUserQuestionTool/prompt.js'
import { EXIT_PLAN_MODE_V2_TOOL_NAME } from '../tools/ExitPlanModeTool/constants.js'
import { FILE_EDIT_TOOL_NAME } from '../tools/FileEditTool/constants.js'
import { FILE_READ_TOOL_NAME } from '../tools/FileReadTool/prompt.js'
import { FILE_WRITE_TOOL_NAME } from '../tools/FileWriteTool/prompt.js'
import { GLOB_TOOL_NAME } from '../tools/GlobTool/prompt.js'
import { GREP_TOOL_NAME } from '../tools/GrepTool/prompt.js'
import {
  buildAutoModeReminder,
  buildPlanModeReminder,
  type PlanModeReminderInput,
  type PlanModeReminderPolicy,
} from '../domain/conversation/modeReminders.js'
import { wrapMessagesInSystemReminder } from '../domain/conversation/systemReminder.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import type { UserMessage } from '../types/message.js'
import { getCurrentProjectConfig } from '../utils/config.js'
import { hasEmbeddedSearchTools } from '../utils/embeddedTools.js'
import {
  getPlanModeV2AgentCount,
  getPlanModeV2ExploreAgentCount,
  getPewterLedgerVariant,
  isPlanModeInterviewPhaseEnabled,
} from '../utils/planModeV2.js'

function getReadOnlyToolNames(): string {
  // Ant-native builds alias find/grep to embedded bfs/ugrep and remove the
  // dedicated Glob/Grep tools from the registry.
  const tools = hasEmbeddedSearchTools()
    ? [FILE_READ_TOOL_NAME, '`find`', '`grep`']
    : [FILE_READ_TOOL_NAME, GLOB_TOOL_NAME, GREP_TOOL_NAME]
  const { allowedTools } = getCurrentProjectConfig()
  const filtered =
    allowedTools && allowedTools.length > 0 && !hasEmbeddedSearchTools()
      ? tools.filter(tool => allowedTools.includes(tool))
      : tools
  return filtered.join(', ')
}

const planModeReminderPolicy: PlanModeReminderPolicy = Object.freeze({
  names: Object.freeze({
    askUserQuestionTool: ASK_USER_QUESTION_TOOL_NAME,
    exitPlanModeTool: EXIT_PLAN_MODE_V2_TOOL_NAME,
    exploreAgentType: EXPLORE_AGENT_TYPE,
    fileEditTool: FILE_EDIT_TOOL_NAME,
    fileWriteTool: FILE_WRITE_TOOL_NAME,
    planAgentType: PLAN_AGENT_TYPE,
  }),
  areExplorePlanAgentsEnabled,
  getExploreAgentCount: getPlanModeV2ExploreAgentCount,
  getPlanAgentCount: getPlanModeV2AgentCount,
  getPlanPhase4Variant: getPewterLedgerVariant,
  getReadOnlyToolNames,
  isInterviewPhaseEnabled: isPlanModeInterviewPhaseEnabled,
})

function createReminderMessage(content: string): UserMessage[] {
  return wrapMessagesInSystemReminder([
    createUserMessage({ content, isMeta: true }),
  ])
}

/** Compose the plan-mode reminder with live gates, config, and tool names. */
export function getPlanModeInstructions(
  input: PlanModeReminderInput,
): UserMessage[] {
  return createReminderMessage(
    buildPlanModeReminder(input, planModeReminderPolicy),
  )
}

/** Compose the full or sparse auto-mode reminder message. */
export function getAutoModeInstructions(input: {
  reminderType: 'full' | 'sparse'
}): UserMessage[] {
  return createReminderMessage(buildAutoModeReminder(input.reminderType))
}
