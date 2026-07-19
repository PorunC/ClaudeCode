import {
  buildAttachmentReminders,
  type AttachmentReminderInput,
  type AttachmentReminderPolicy,
} from '../domain/conversation/attachmentReminders.js'
import { wrapMessagesInSystemReminder } from '../domain/conversation/systemReminder.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import type { UserMessage } from '../types/message.js'
import { EXIT_PLAN_MODE_V2_TOOL_NAME } from '../tools/ExitPlanModeTool/constants.js'
import { FILE_READ_TOOL_NAME } from '../tools/FileReadTool/prompt.js'
import { SEND_MESSAGE_TOOL_NAME } from '../tools/SendMessageTool/constants.js'
import { TASK_CREATE_TOOL_NAME } from '../tools/TaskCreateTool/constants.js'
import { TASK_OUTPUT_TOOL_NAME } from '../tools/TaskOutputTool/constants.js'
import { TASK_UPDATE_TOOL_NAME } from '../tools/TaskUpdateTool/constants.js'
import { formatFileSize, formatNumber } from '../utils/format.js'

const attachmentReminderPolicy: AttachmentReminderPolicy = Object.freeze({
  names: Object.freeze({
    exitPlanModeTool: EXIT_PLAN_MODE_V2_TOOL_NAME,
    fileReadTool: FILE_READ_TOOL_NAME,
    sendMessageTool: SEND_MESSAGE_TOOL_NAME,
    taskCreateTool: TASK_CREATE_TOOL_NAME,
    taskOutputTool: TASK_OUTPUT_TOOL_NAME,
    taskUpdateTool: TASK_UPDATE_TOOL_NAME,
  }),
  formatFileSize,
  formatNumber,
})

/** Bind runtime names and construct wrapped model-only reminder messages. */
export function getAttachmentReminderMessages(
  input: AttachmentReminderInput,
): UserMessage[] {
  return wrapMessagesInSystemReminder(
    buildAttachmentReminders(input, attachmentReminderPolicy).map(content =>
      createUserMessage({ content, isMeta: true }),
    ),
  )
}
