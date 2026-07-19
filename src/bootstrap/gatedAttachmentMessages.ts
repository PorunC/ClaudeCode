import { feature } from 'bun:bundle'
import {
  buildSkillDiscoveryReminder,
  buildTeamContextReminder,
  buildVerifyPlanReminder,
} from '../domain/conversation/gatedAttachmentMessages.js'
import { wrapMessagesInSystemReminder } from '../domain/conversation/systemReminder.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import type { UserMessage } from '../types/message.js'
import { AGENT_TOOL_NAME } from '../tools/AgentTool/constants.js'
import { isAgentSwarmsEnabled } from '../utils/agentSwarmsEnabled.js'
import type { Attachment } from '../utils/attachments.js'
import { isTodoV2Enabled } from '../utils/tasks.js'
import { getAttachmentReminderMessages } from './attachmentReminderMessages.js'

function getTeammateMailbox(): typeof import('../utils/teammateMailbox.js') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../utils/teammateMailbox.js')
}

function createWrappedReminder(content: string): UserMessage[] {
  return wrapMessagesInSystemReminder([
    createUserMessage({ content, isMeta: true }),
  ])
}

/**
 * Compose attachment branches whose availability depends on runtime or build
 * gates. Null means the caller must continue with ordinary attachment routing.
 */
export function getGatedAttachmentMessages(
  attachment: Attachment,
): UserMessage[] | null {
  // Preserve evaluation order: this runtime gate is checked for every attachment.
  if (isAgentSwarmsEnabled()) {
    if (attachment.type === 'teammate_mailbox') {
      return [
        createUserMessage({
          content: getTeammateMailbox().formatTeammateMessages(
            attachment.messages,
          ),
          isMeta: true,
        }),
      ]
    }
    if (attachment.type === 'team_context') {
      return [
        createUserMessage({
          content: buildTeamContextReminder(attachment),
          isMeta: true,
        }),
      ]
    }
  }

  // Keep the attachment type literal inside this direct feature guard for DCE.
  if (feature('EXPERIMENTAL_SKILL_SEARCH')) {
    if (attachment.type === 'skill_discovery') {
      const content = buildSkillDiscoveryReminder(attachment)
      return content === null ? [] : createWrappedReminder(content)
    }
  }

  switch (attachment.type) {
    case 'task_reminder':
      if (!isTodoV2Enabled()) return []
      return getAttachmentReminderMessages(attachment)
    case 'context_efficiency': {
      if (feature('HISTORY_SNIP')) {
        const { SNIP_NUDGE_TEXT } =
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          require('../services/compact/snipCompact.js') as typeof import('../services/compact/snipCompact.js')
        return createWrappedReminder(SNIP_NUDGE_TEXT)
      }
      return []
    }
    case 'verify_plan_reminder': {
      // Keep this environment check local so external builds can eliminate the name.
      /* eslint-disable-next-line custom-rules/no-process-env-top-level */
      const toolName =
        process.env.CLAUDE_CODE_VERIFY_PLAN === 'true'
          ? 'VerifyPlanExecution'
          : ''
      return createWrappedReminder(
        buildVerifyPlanReminder(toolName, AGENT_TOOL_NAME),
      )
    }
    default:
      return null
  }
}
