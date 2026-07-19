export type AttachmentNormalizationInput = Readonly<{
  type: string
}>

type AttachmentOfType<
  Attachment extends AttachmentNormalizationInput,
  Type extends string,
> = Extract<Attachment, { type: Type }>

export const REMINDER_ATTACHMENT_TYPES = [
  'edited_text_file',
  'compact_file_reference',
  'pdf_reference',
  'selected_lines_in_ide',
  'opened_file_in_ide',
  'plan_file_reference',
  'invoked_skills',
  'todo_reminder',
  'nested_memory',
  'dynamic_skill',
  'skill_listing',
  'plan_mode_reentry',
  'plan_mode_exit',
  'auto_mode_exit',
  'critical_system_reminder',
  'agent_mention',
  'task_status',
  'token_usage',
  'budget_usd',
  'output_token_usage',
  'hook_blocking_error',
  'hook_success',
  'hook_additional_context',
  'hook_stopped_continuation',
  'compaction_reminder',
  'date_change',
  'ultrathink_effort',
  'deferred_tools_delta',
  'agent_listing_delta',
  'mcp_instructions_delta',
  'already_read_file',
  'command_permissions',
  'edited_image_file',
  'hook_cancelled',
  'hook_error_during_execution',
  'hook_non_blocking_error',
  'hook_system_message',
  'structured_output',
  'hook_permission_decision',
] as const

export type ReminderAttachmentType =
  (typeof REMINDER_ATTACHMENT_TYPES)[number]

const REMINDER_ATTACHMENT_TYPE_SET = new Set<string>(
  REMINDER_ATTACHMENT_TYPES,
)

export type AttachmentNormalizationHandlers<
  Attachment extends AttachmentNormalizationInput,
  Message,
> = Readonly<{
  getGatedMessages(attachment: Attachment): Message[] | null
  projectDirectory(
    attachment: AttachmentOfType<Attachment, 'directory'>,
  ): Message[]
  projectFile(
    attachment: AttachmentOfType<Attachment, 'file'>,
  ): Message[] | null
  projectReminder(
    attachment: AttachmentOfType<Attachment, ReminderAttachmentType>,
  ): Message[]
  projectRelevantMemories(
    attachment: AttachmentOfType<Attachment, 'relevant_memories'>,
  ): Message[]
  projectQueuedCommand(
    attachment: AttachmentOfType<Attachment, 'queued_command'>,
  ): Message[]
  projectOutputStyle(
    attachment: AttachmentOfType<Attachment, 'output_style'>,
  ): Message[]
  projectDiagnostics(
    attachment: AttachmentOfType<Attachment, 'diagnostics'>,
  ): Message[]
  projectPlanMode(
    attachment: AttachmentOfType<Attachment, 'plan_mode'>,
  ): Message[]
  projectAutoMode(
    attachment: AttachmentOfType<Attachment, 'auto_mode'>,
  ): Message[]
  projectMcpResource(
    attachment: AttachmentOfType<Attachment, 'mcp_resource'>,
  ): Message[]
  projectAsyncHookResponse(
    attachment: AttachmentOfType<Attachment, 'async_hook_response'>,
  ): Message[]
  projectCompanionIntro(
    attachment: AttachmentOfType<Attachment, 'companion_intro'>,
  ): Message[]
  reportUnknownAttachment(type: string): void
}>

const LEGACY_ATTACHMENT_TYPES = new Set([
  'autocheckpointing',
  'background_task_status',
  'todo',
  'task_progress',
  'ultramemory',
])

/** Route an attachment through injected projectors without performing I/O. */
export function routeAttachmentForAPI<
  Attachment extends AttachmentNormalizationInput,
  Message,
>(
  attachment: Attachment,
  handlers: AttachmentNormalizationHandlers<Attachment, Message>,
): Message[] {
  const gatedMessages = handlers.getGatedMessages(attachment)
  if (gatedMessages !== null) return gatedMessages

  if (REMINDER_ATTACHMENT_TYPE_SET.has(attachment.type)) {
    return handlers.projectReminder(
      attachment as AttachmentOfType<Attachment, ReminderAttachmentType>,
    )
  }

  switch (attachment.type) {
    case 'directory':
      return handlers.projectDirectory(
        attachment as AttachmentOfType<Attachment, 'directory'>,
      )
    case 'file': {
      const messages = handlers.projectFile(
        attachment as AttachmentOfType<Attachment, 'file'>,
      )
      if (messages !== null) return messages
      break
    }
    case 'relevant_memories':
      return handlers.projectRelevantMemories(
        attachment as AttachmentOfType<Attachment, 'relevant_memories'>,
      )
    case 'queued_command':
      return handlers.projectQueuedCommand(
        attachment as AttachmentOfType<Attachment, 'queued_command'>,
      )
    case 'output_style':
      return handlers.projectOutputStyle(
        attachment as AttachmentOfType<Attachment, 'output_style'>,
      )
    case 'diagnostics':
      return handlers.projectDiagnostics(
        attachment as AttachmentOfType<Attachment, 'diagnostics'>,
      )
    case 'plan_mode':
      return handlers.projectPlanMode(
        attachment as AttachmentOfType<Attachment, 'plan_mode'>,
      )
    case 'auto_mode':
      return handlers.projectAutoMode(
        attachment as AttachmentOfType<Attachment, 'auto_mode'>,
      )
    case 'mcp_resource':
      return handlers.projectMcpResource(
        attachment as AttachmentOfType<Attachment, 'mcp_resource'>,
      )
    case 'async_hook_response':
      return handlers.projectAsyncHookResponse(
        attachment as AttachmentOfType<Attachment, 'async_hook_response'>,
      )
    case 'companion_intro':
      return handlers.projectCompanionIntro(
        attachment as AttachmentOfType<Attachment, 'companion_intro'>,
      )
  }

  if (LEGACY_ATTACHMENT_TYPES.has(attachment.type)) return []

  handlers.reportUnknownAttachment(attachment.type)
  return []
}
