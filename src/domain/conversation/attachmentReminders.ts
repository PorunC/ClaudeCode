export type AttachmentReminderNames = Readonly<{
  exitPlanModeTool: string
  fileReadTool: string
  sendMessageTool: string
  taskCreateTool: string
  taskOutputTool: string
  taskUpdateTool: string
}>

export type AttachmentReminderPolicy = Readonly<{
  names: AttachmentReminderNames
  formatFileSize(sizeInBytes: number): string
  formatNumber(value: number): string
}>

type NoopAttachmentReminder = {
  type:
    | 'already_read_file'
    | 'command_permissions'
    | 'dynamic_skill'
    | 'edited_image_file'
    | 'hook_cancelled'
    | 'hook_error_during_execution'
    | 'hook_non_blocking_error'
    | 'hook_permission_decision'
    | 'hook_system_message'
    | 'structured_output'
}

export type AttachmentReminderInput =
  | {
      type: 'edited_text_file'
      filename: string
      snippet: string
    }
  | {
      type: 'compact_file_reference'
      filename: string
    }
  | {
      type: 'pdf_reference'
      filename: string
      pageCount: number
      fileSize: number
    }
  | {
      type: 'selected_lines_in_ide'
      lineStart: number
      lineEnd: number
      filename: string
      content: string
    }
  | {
      type: 'opened_file_in_ide'
      filename: string
    }
  | {
      type: 'plan_file_reference'
      planFilePath: string
      planContent: string
    }
  | {
      type: 'invoked_skills'
      skills: ReadonlyArray<{
        name: string
        path: string
        content: string
      }>
    }
  | {
      type: 'todo_reminder'
      content: ReadonlyArray<{ status: string; content: string }>
    }
  | {
      type: 'task_reminder'
      content: ReadonlyArray<{ id: string; status: string; subject: string }>
    }
  | {
      type: 'nested_memory'
      content: { path: string; content: string }
    }
  | {
      type: 'skill_listing'
      content: string
    }
  | {
      type: 'plan_mode_reentry'
      planFilePath: string
    }
  | {
      type: 'plan_mode_exit'
      planFilePath: string
      planExists: boolean
    }
  | { type: 'auto_mode_exit' }
  | { type: 'critical_system_reminder'; content: string }
  | { type: 'agent_mention'; agentType: string }
  | {
      type: 'task_status'
      taskId: string
      taskType: string
      status: 'pending' | 'running' | 'completed' | 'failed' | 'killed'
      description: string
      deltaSummary: string | null
      outputFilePath?: string
    }
  | { type: 'token_usage'; used: number; total: number; remaining: number }
  | { type: 'budget_usd'; used: number; total: number; remaining: number }
  | {
      type: 'output_token_usage'
      turn: number
      session: number
      budget: number | null
    }
  | {
      type: 'hook_blocking_error'
      hookName: string
      blockingError: { command: string; blockingError: string }
    }
  | {
      type: 'hook_success'
      hookName: string
      hookEvent: string
      content: string
    }
  | {
      type: 'hook_additional_context'
      hookName: string
      content: ReadonlyArray<string>
    }
  | {
      type: 'hook_stopped_continuation'
      hookName: string
      message: string
    }
  | { type: 'compaction_reminder' }
  | { type: 'date_change'; newDate: string }
  | { type: 'ultrathink_effort'; level: string }
  | {
      type: 'deferred_tools_delta'
      addedLines: ReadonlyArray<string>
      removedNames: ReadonlyArray<string>
    }
  | {
      type: 'agent_listing_delta'
      addedLines: ReadonlyArray<string>
      removedTypes: ReadonlyArray<string>
      isInitial: boolean
      showConcurrencyNote: boolean
    }
  | {
      type: 'mcp_instructions_delta'
      addedBlocks: ReadonlyArray<string>
      removedNames: ReadonlyArray<string>
    }
  | NoopAttachmentReminder

/** Build model-only attachment reminder content without message or runtime I/O. */
export function buildAttachmentReminders(
  input: AttachmentReminderInput,
  policy: AttachmentReminderPolicy,
): string[] {
  switch (input.type) {
    case 'edited_text_file':
      return [
        `Note: ${input.filename} was modified, either by the user or by a linter. This change was intentional, so make sure to take it into account as you proceed (ie. don't revert it unless the user asks you to). Don't tell the user this, since they are already aware. Here are the relevant changes (shown with line numbers):\n${input.snippet}`,
      ]
    case 'compact_file_reference':
      return [
        `Note: ${input.filename} was read before the last conversation was summarized, but the contents are too large to include. Use ${policy.names.fileReadTool} tool if you need to access it.`,
      ]
    case 'pdf_reference':
      return [
        `PDF file: ${input.filename} (${input.pageCount} pages, ${policy.formatFileSize(input.fileSize)}). ` +
          `This PDF is too large to read all at once. You MUST use the ${policy.names.fileReadTool} tool with the pages parameter ` +
          `to read specific page ranges (e.g., pages: "1-5"). Do NOT call ${policy.names.fileReadTool} without the pages parameter ` +
          `or it will fail. Start by reading the first few pages to understand the structure, then read more as needed. ` +
          `Maximum 20 pages per request.`,
      ]
    case 'selected_lines_in_ide': {
      const maxSelectionLength = 2000
      const content =
        input.content.length > maxSelectionLength
          ? input.content.substring(0, maxSelectionLength) +
            '\n... (truncated)'
          : input.content
      return [
        `The user selected the lines ${input.lineStart} to ${input.lineEnd} from ${input.filename}:\n${content}\n\nThis may or may not be related to the current task.`,
      ]
    }
    case 'opened_file_in_ide':
      return [
        `The user opened the file ${input.filename} in the IDE. This may or may not be related to the current task.`,
      ]
    case 'plan_file_reference':
      return [
        `A plan file exists from plan mode at: ${input.planFilePath}\n\nPlan contents:\n\n${input.planContent}\n\nIf this plan is relevant to the current work and not already complete, continue working on it.`,
      ]
    case 'invoked_skills': {
      if (input.skills.length === 0) return []
      const skills = input.skills
        .map(
          skill =>
            `### Skill: ${skill.name}\nPath: ${skill.path}\n\n${skill.content}`,
        )
        .join('\n\n---\n\n')
      return [
        `The following skills were invoked in this session. Continue to follow these guidelines:\n\n${skills}`,
      ]
    }
    case 'todo_reminder': {
      const items = input.content
        .map((todo, index) => `${index + 1}. [${todo.status}] ${todo.content}`)
        .join('\n')
      let reminder = `The TodoWrite tool hasn't been used recently. If you're working on tasks that would benefit from tracking progress, consider using the TodoWrite tool to track progress. Also consider cleaning up the todo list if has become stale and no longer matches what you are working on. Only use it if it's relevant to the current work. This is just a gentle reminder - ignore if not applicable. Make sure that you NEVER mention this reminder to the user\n`
      if (items.length > 0) {
        reminder += `\n\nHere are the existing contents of your todo list:\n\n[${items}]`
      }
      return [reminder]
    }
    case 'task_reminder': {
      const items = input.content
        .map(task => `#${task.id}. [${task.status}] ${task.subject}`)
        .join('\n')
      let reminder = `The task tools haven't been used recently. If you're working on tasks that would benefit from tracking progress, consider using ${policy.names.taskCreateTool} to add new tasks and ${policy.names.taskUpdateTool} to update task status (set to in_progress when starting, completed when done). Also consider cleaning up the task list if it has become stale. Only use these if relevant to the current work. This is just a gentle reminder - ignore if not applicable. Make sure that you NEVER mention this reminder to the user\n`
      if (items.length > 0) {
        reminder += `\n\nHere are the existing tasks:\n\n${items}`
      }
      return [reminder]
    }
    case 'nested_memory':
      return [
        `Contents of ${input.content.path}:\n\n${input.content.content}`,
      ]
    case 'skill_listing':
      return input.content
        ? [
            `The following skills are available for use with the Skill tool:\n\n${input.content}`,
          ]
        : []
    case 'plan_mode_reentry':
      return [buildPlanModeReentryReminder(input, policy.names)]
    case 'plan_mode_exit': {
      const planReference = input.planExists
        ? ` The plan file is located at ${input.planFilePath} if you need to reference it.`
        : ''
      return [
        `## Exited Plan Mode\n\nYou have exited plan mode. You can now make edits, run tools, and take actions.${planReference}`,
      ]
    }
    case 'auto_mode_exit':
      return [
        `## Exited Auto Mode\n\nYou have exited auto mode. The user may now want to interact more directly. You should ask clarifying questions when the approach is ambiguous rather than making assumptions.`,
      ]
    case 'critical_system_reminder':
      return [input.content]
    case 'agent_mention':
      return [
        `The user has expressed a desire to invoke the agent "${input.agentType}". Please invoke the agent appropriately, passing in the required context to it. `,
      ]
    case 'task_status':
      return [buildTaskStatusReminder(input, policy.names)]
    case 'token_usage':
      return [
        `Token usage: ${input.used}/${input.total}; ${input.remaining} remaining`,
      ]
    case 'budget_usd':
      return [
        `USD budget: $${input.used}/$${input.total}; $${input.remaining} remaining`,
      ]
    case 'output_token_usage': {
      const turn =
        input.budget !== null
          ? `${policy.formatNumber(input.turn)} / ${policy.formatNumber(input.budget)}`
          : policy.formatNumber(input.turn)
      return [
        `Output tokens \u2014 turn: ${turn} \u00b7 session: ${policy.formatNumber(input.session)}`,
      ]
    }
    case 'hook_blocking_error':
      return [
        `${input.hookName} hook blocking error from command: "${input.blockingError.command}": ${input.blockingError.blockingError}`,
      ]
    case 'hook_success':
      return (input.hookEvent === 'SessionStart' ||
        input.hookEvent === 'UserPromptSubmit') &&
        input.content !== ''
        ? [`${input.hookName} hook success: ${input.content}`]
        : []
    case 'hook_additional_context':
      return input.content.length > 0
        ? [
            `${input.hookName} hook additional context: ${input.content.join('\n')}`,
          ]
        : []
    case 'hook_stopped_continuation':
      return [
        `${input.hookName} hook stopped continuation: ${input.message}`,
      ]
    case 'compaction_reminder':
      return [
        'Auto-compact is enabled. When the context window is nearly full, older messages will be automatically summarized so you can continue working seamlessly. There is no need to stop or rush \u2014 you have unlimited context through automatic compaction.',
      ]
    case 'date_change':
      return [
        `The date has changed. Today's date is now ${input.newDate}. DO NOT mention this to the user explicitly because they are already aware.`,
      ]
    case 'ultrathink_effort':
      return [
        `The user has requested reasoning effort level: ${input.level}. Apply this to the current turn.`,
      ]
    case 'deferred_tools_delta':
      return [buildDeferredToolsDeltaReminder(input)]
    case 'agent_listing_delta':
      return [buildAgentListingDeltaReminder(input)]
    case 'mcp_instructions_delta':
      return [buildMcpInstructionsDeltaReminder(input)]
    case 'already_read_file':
    case 'command_permissions':
    case 'dynamic_skill':
    case 'edited_image_file':
    case 'hook_cancelled':
    case 'hook_error_during_execution':
    case 'hook_non_blocking_error':
    case 'hook_permission_decision':
    case 'hook_system_message':
    case 'structured_output':
      return []
    default:
      input satisfies never
      return []
  }
}

function buildPlanModeReentryReminder(
  input: Extract<AttachmentReminderInput, { type: 'plan_mode_reentry' }>,
  names: AttachmentReminderNames,
): string {
  return `## Re-entering Plan Mode

You are returning to plan mode after having previously exited it. A plan file exists at ${input.planFilePath} from your previous planning session.

**Before proceeding with any new planning, you should:**
1. Read the existing plan file to understand what was previously planned
2. Evaluate the user's current request against that plan
3. Decide how to proceed:
   - **Different task**: If the user's request is for a different task\u2014even if it's similar or related\u2014start fresh by overwriting the existing plan
   - **Same task, continuing**: If this is explicitly a continuation or refinement of the exact same task, modify the existing plan while cleaning up outdated or irrelevant sections
4. Continue on with the plan process and most importantly you should always edit the plan file one way or the other before calling ${names.exitPlanModeTool}

Treat this as a fresh planning session. Do not assume the existing plan is relevant without evaluating it first.`
}

function buildTaskStatusReminder(
  input: Extract<AttachmentReminderInput, { type: 'task_status' }>,
  names: AttachmentReminderNames,
): string {
  if (input.status === 'killed') {
    return `Task "${input.description}" (${input.taskId}) was stopped by the user.`
  }

  if (input.status === 'running') {
    const parts = [
      `Background agent "${input.description}" (${input.taskId}) is still running.`,
    ]
    if (input.deltaSummary) parts.push(`Progress: ${input.deltaSummary}`)
    parts.push(
      input.outputFilePath
        ? `Do NOT spawn a duplicate. You will be notified when it completes. You can read partial output at ${input.outputFilePath} or send it a message with ${names.sendMessageTool}.`
        : `Do NOT spawn a duplicate. You will be notified when it completes. You can check its progress with the ${names.taskOutputTool} tool or send it a message with ${names.sendMessageTool}.`,
    )
    return parts.join(' ')
  }

  const parts = [
    `Task ${input.taskId}`,
    `(type: ${input.taskType})`,
    `(status: ${input.status})`,
    `(description: ${input.description})`,
  ]
  if (input.deltaSummary) parts.push(`Delta: ${input.deltaSummary}`)
  parts.push(
    input.outputFilePath
      ? `Read the output file to retrieve the result: ${input.outputFilePath}`
      : `You can check its output using the ${names.taskOutputTool} tool.`,
  )
  return parts.join(' ')
}

function buildDeferredToolsDeltaReminder(
  input: Extract<AttachmentReminderInput, { type: 'deferred_tools_delta' }>,
): string {
  const parts: string[] = []
  if (input.addedLines.length > 0) {
    parts.push(
      `The following deferred tools are now available via ToolSearch:\n${input.addedLines.join('\n')}`,
    )
  }
  if (input.removedNames.length > 0) {
    parts.push(
      `The following deferred tools are no longer available (their MCP server disconnected). Do not search for them \u2014 ToolSearch will return no match:\n${input.removedNames.join('\n')}`,
    )
  }
  return parts.join('\n\n')
}

function buildAgentListingDeltaReminder(
  input: Extract<AttachmentReminderInput, { type: 'agent_listing_delta' }>,
): string {
  const parts: string[] = []
  if (input.addedLines.length > 0) {
    const header = input.isInitial
      ? 'Available agent types for the Agent tool:'
      : 'New agent types are now available for the Agent tool:'
    parts.push(`${header}\n${input.addedLines.join('\n')}`)
  }
  if (input.removedTypes.length > 0) {
    parts.push(
      `The following agent types are no longer available:\n${input.removedTypes.map(type => `- ${type}`).join('\n')}`,
    )
  }
  if (input.isInitial && input.showConcurrencyNote) {
    parts.push(
      'Launch multiple agents concurrently whenever possible, to maximize performance; to do that, use a single message with multiple tool uses.',
    )
  }
  return parts.join('\n\n')
}

function buildMcpInstructionsDeltaReminder(
  input: Extract<AttachmentReminderInput, { type: 'mcp_instructions_delta' }>,
): string {
  const parts: string[] = []
  if (input.addedBlocks.length > 0) {
    parts.push(
      `# MCP Server Instructions\n\nThe following MCP servers have provided instructions for how to use their tools and resources:\n\n${input.addedBlocks.join('\n\n')}`,
    )
  }
  if (input.removedNames.length > 0) {
    parts.push(
      `The following MCP servers have disconnected. Their instructions above no longer apply:\n${input.removedNames.join('\n')}`,
    )
  }
  return parts.join('\n\n')
}
