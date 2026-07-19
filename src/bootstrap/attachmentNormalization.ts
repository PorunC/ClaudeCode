import {
  routeAttachmentForAPI,
  type AttachmentNormalizationHandlers,
} from '../application/conversation/attachmentNormalization.js'
import { companionIntroText } from '../buddy/prompt.js'
import { OUTPUT_STYLE_CONFIG } from '../constants/outputStyles.js'
import { wrapMessagesInSystemReminder } from '../domain/conversation/systemReminder.js'
import {
  createToolResultMessage,
  createToolUseMessage,
} from '../infrastructure/messages/attachmentToolProjection.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import { memoryHeader } from '../memdir/memoryAge.js'
import { formatDiagnosticsSummary } from '../presentation/diagnostics/formatDiagnostics.js'
import { mapBashResultToToolResultBlockParam } from '../tools/BashTool/resultMapping.js'
import { BASH_TOOL_NAME } from '../tools/BashTool/toolName.js'
import {
  FileReadTool,
  type Output as FileReadToolOutput,
} from '../tools/FileReadTool/FileReadTool.js'
import { MAX_LINES_TO_READ } from '../tools/FileReadTool/prompt.js'
import type { Attachment } from '../utils/attachments.js'
import { quote } from '../utils/bash/shellQuote.js'
import { logAntError } from '../utils/debug.js'
import { jsonStringify } from '../utils/slowOperations.js'
import { getAttachmentReminderMessages } from './attachmentReminderMessages.js'
import { getGatedAttachmentMessages } from './gatedAttachmentMessages.js'
import { getMcpResourceMessages } from './mcpResourceMessages.js'
import {
  getAutoModeInstructions,
  getPlanModeInstructions,
} from './modeReminderMessages.js'
import { getQueuedCommandMessages } from './queuedCommandMessages.js'
import type { UserMessage } from '../types/message.js'

type AttachmentByType<Type extends Attachment['type']> = Extract<
  Attachment,
  { type: Type }
>

const bashAttachmentResultMapper = {
  name: BASH_TOOL_NAME,
  mapToolResultToToolResultBlockParam: mapBashResultToToolResultBlockParam,
}

function projectDirectoryAttachment(
  attachment: AttachmentByType<'directory'>,
): UserMessage[] {
  return wrapMessagesInSystemReminder([
    createToolUseMessage(
      BASH_TOOL_NAME,
      {
        command: `ls ${quote([attachment.path])}`,
        description: `Lists files in ${attachment.path}`,
      },
      jsonStringify,
    ),
    createToolResultMessage(
      bashAttachmentResultMapper,
      {
        stdout: attachment.content,
        stderr: '',
        interrupted: false,
      },
      jsonStringify,
    ),
  ])
}

function projectFileAttachment(
  attachment: AttachmentByType<'file'>,
): UserMessage[] | null {
  const fileContent = attachment.content as FileReadToolOutput
  switch (fileContent.type) {
    case 'image':
    case 'notebook':
    case 'pdf':
      return wrapMessagesInSystemReminder([
        createToolUseMessage(
          FileReadTool.name,
          { file_path: attachment.filename },
          jsonStringify,
        ),
        createToolResultMessage(FileReadTool, fileContent, jsonStringify),
      ])
    case 'text':
      return wrapMessagesInSystemReminder([
        createToolUseMessage(
          FileReadTool.name,
          { file_path: attachment.filename },
          jsonStringify,
        ),
        createToolResultMessage(FileReadTool, fileContent, jsonStringify),
        ...(attachment.truncated
          ? [
              createUserMessage({
                content: `Note: The file ${attachment.filename} was too large and has been truncated to the first ${MAX_LINES_TO_READ} lines. Don't tell the user about this truncation. Use ${FileReadTool.name} to read more of the file if you need.`,
                isMeta: true,
              }),
            ]
          : []),
      ])
    default:
      return null
  }
}

function projectRelevantMemoriesAttachment(
  attachment: AttachmentByType<'relevant_memories'>,
): UserMessage[] {
  return wrapMessagesInSystemReminder(
    attachment.memories.map(memory => {
      const header =
        memory.header ?? memoryHeader(memory.path, memory.mtimeMs)
      return createUserMessage({
        content: `${header}\n\n${memory.content}`,
        isMeta: true,
      })
    }),
  )
}

function projectOutputStyleAttachment(
  attachment: AttachmentByType<'output_style'>,
): UserMessage[] {
  const outputStyle =
    OUTPUT_STYLE_CONFIG[
      attachment.style as keyof typeof OUTPUT_STYLE_CONFIG
    ]
  if (!outputStyle) return []

  return wrapMessagesInSystemReminder([
    createUserMessage({
      content: `${outputStyle.name} output style is active. Remember to follow the specific guidelines for this style.`,
      isMeta: true,
    }),
  ])
}

function projectDiagnosticsAttachment(
  attachment: AttachmentByType<'diagnostics'>,
): UserMessage[] {
  if (attachment.files.length === 0) return []

  const summary = formatDiagnosticsSummary(attachment.files)
  return wrapMessagesInSystemReminder([
    createUserMessage({
      content: `<new-diagnostics>The following new diagnostic issues were detected:\n\n${summary}</new-diagnostics>`,
      isMeta: true,
    }),
  ])
}

function projectAsyncHookResponseAttachment(
  attachment: AttachmentByType<'async_hook_response'>,
): UserMessage[] {
  const response = attachment.response
  const messages: UserMessage[] = []

  if (response.systemMessage) {
    messages.push(
      createUserMessage({ content: response.systemMessage, isMeta: true }),
    )
  }
  if (
    response.hookSpecificOutput &&
    'additionalContext' in response.hookSpecificOutput &&
    response.hookSpecificOutput.additionalContext
  ) {
    messages.push(
      createUserMessage({
        content: response.hookSpecificOutput.additionalContext,
        isMeta: true,
      }),
    )
  }

  return wrapMessagesInSystemReminder(messages)
}

function projectCompanionIntroAttachment(
  attachment: AttachmentByType<'companion_intro'>,
): UserMessage[] {
  return wrapMessagesInSystemReminder([
    createUserMessage({
      content: companionIntroText(attachment.name, attachment.species),
      isMeta: true,
    }),
  ])
}

const attachmentNormalizationHandlers = {
  getGatedMessages: getGatedAttachmentMessages,
  projectDirectory: projectDirectoryAttachment,
  projectFile: projectFileAttachment,
  projectReminder: getAttachmentReminderMessages,
  projectRelevantMemories: projectRelevantMemoriesAttachment,
  projectQueuedCommand: getQueuedCommandMessages,
  projectOutputStyle: projectOutputStyleAttachment,
  projectDiagnostics: projectDiagnosticsAttachment,
  projectPlanMode: getPlanModeInstructions,
  projectAutoMode: getAutoModeInstructions,
  projectMcpResource: getMcpResourceMessages,
  projectAsyncHookResponse: projectAsyncHookResponseAttachment,
  projectCompanionIntro: projectCompanionIntroAttachment,
  reportUnknownAttachment(type: string) {
    logAntError(
      'normalizeAttachmentForAPI',
      new Error(`Unknown attachment type: ${type}`),
    )
  },
} satisfies AttachmentNormalizationHandlers<Attachment, UserMessage>

/** Project a restored attachment into its model-facing user messages. */
export function normalizeAttachmentForAPI(
  attachment: Attachment,
): UserMessage[] {
  return routeAttachmentForAPI(attachment, attachmentNormalizationHandlers)
}
