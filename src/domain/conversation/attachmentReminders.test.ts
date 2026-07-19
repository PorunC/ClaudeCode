import { describe, expect, test } from 'bun:test'
import {
  buildAttachmentReminders,
  type AttachmentReminderInput,
  type AttachmentReminderPolicy,
} from './attachmentReminders.js'

function createPolicy(): {
  policy: AttachmentReminderPolicy
  calls: Array<[string, number]>
} {
  const calls: Array<[string, number]> = []
  return {
    calls,
    policy: {
      names: {
        exitPlanModeTool: 'ExitPlanX',
        fileReadTool: 'ReadX',
        sendMessageTool: 'SendX',
        taskCreateTool: 'CreateX',
        taskOutputTool: 'OutputX',
        taskUpdateTool: 'UpdateX',
      },
      formatFileSize(value) {
        calls.push(['file-size', value])
        return `${value}-bytes`
      },
      formatNumber(value) {
        calls.push(['number', value])
        return `n${value}`
      },
    },
  }
}

function build(input: AttachmentReminderInput): string[] {
  return buildAttachmentReminders(input, createPolicy().policy)
}

describe('attachment reminder domain rules', () => {
  test('builds file and IDE context without runtime dependencies', () => {
    const { policy, calls } = createPolicy()
    expect(
      buildAttachmentReminders(
        {
          type: 'pdf_reference',
          filename: 'manual.pdf',
          pageCount: 30,
          fileSize: 1536,
        },
        policy,
      ),
    ).toEqual([
      'PDF file: manual.pdf (30 pages, 1536-bytes). ' +
        'This PDF is too large to read all at once. You MUST use the ReadX tool with the pages parameter ' +
        'to read specific page ranges (e.g., pages: "1-5"). Do NOT call ReadX without the pages parameter ' +
        'or it will fail. Start by reading the first few pages to understand the structure, then read more as needed. ' +
        'Maximum 20 pages per request.',
    ])
    expect(calls).toEqual([['file-size', 1536]])

    const selection = build({
      type: 'selected_lines_in_ide',
      filename: 'file.ts',
      lineStart: 2,
      lineEnd: 4,
      content: 'x'.repeat(2001),
    })[0]!
    expect(selection).toStartWith(
      'The user selected the lines 2 to 4 from file.ts:\n',
    )
    expect(selection).toContain(`${'x'.repeat(2000)}\n... (truncated)`)
    expect(selection).toEndWith(
      '\n\nThis may or may not be related to the current task.',
    )
  })

  test('formats invoked skills and task lists in input order', () => {
    expect(
      build({
        type: 'invoked_skills',
        skills: [
          { name: 'one', path: '/one', content: 'first' },
          { name: 'two', path: '/two', content: 'second' },
        ],
      }),
    ).toEqual([
      'The following skills were invoked in this session. Continue to follow these guidelines:\n\n' +
        '### Skill: one\nPath: /one\n\nfirst\n\n---\n\n' +
        '### Skill: two\nPath: /two\n\nsecond',
    ])
    expect(build({ type: 'invoked_skills', skills: [] })).toEqual([])

    expect(
      build({
        type: 'todo_reminder',
        content: [
          { status: 'pending', content: 'first' },
          { status: 'completed', content: 'second' },
        ],
      })[0],
    ).toEndWith(
      'Here are the existing contents of your todo list:\n\n[1. [pending] first\n2. [completed] second]',
    )
    expect(
      build({
        type: 'task_reminder',
        content: [{ id: '7', status: 'in_progress', subject: 'ship' }],
      })[0],
    ).toContain(
      'consider using CreateX to add new tasks and UpdateX to update task status',
    )
  })

  test('builds plan transition reminders with injected Tool names', () => {
    const reentry = build({
      type: 'plan_mode_reentry',
      planFilePath: '/tmp/plan.md',
    })[0]!
    expect(reentry).toContain('A plan file exists at /tmp/plan.md')
    expect(reentry).toContain('before calling ExitPlanX')
    expect(reentry).toContain('different task\u2014even if')

    expect(
      build({
        type: 'plan_mode_exit',
        planFilePath: '/tmp/plan.md',
        planExists: true,
      }),
    ).toEqual([
      '## Exited Plan Mode\n\nYou have exited plan mode. You can now make edits, run tools, and take actions. The plan file is located at /tmp/plan.md if you need to reference it.',
    ])
    expect(
      build({
        type: 'plan_mode_exit',
        planFilePath: '/tmp/missing.md',
        planExists: false,
      })[0],
    ).not.toContain('/tmp/missing.md')
  })

  test('maps every background task state without performing I/O', () => {
    const base = {
      type: 'task_status' as const,
      taskId: 'task-1',
      taskType: 'local_agent',
      description: 'analysis',
      deltaSummary: null,
    }
    expect(build({ ...base, status: 'killed' })).toEqual([
      'Task "analysis" (task-1) was stopped by the user.',
    ])
    expect(build({ ...base, status: 'running' })).toEqual([
      'Background agent "analysis" (task-1) is still running. Do NOT spawn a duplicate. You will be notified when it completes. You can check its progress with the OutputX tool or send it a message with SendX.',
    ])
    expect(
      build({
        ...base,
        status: 'running',
        deltaSummary: 'halfway',
        outputFilePath: '/tmp/output',
      }),
    ).toEqual([
      'Background agent "analysis" (task-1) is still running. Progress: halfway Do NOT spawn a duplicate. You will be notified when it completes. You can read partial output at /tmp/output or send it a message with SendX.',
    ])
    expect(
      build({ ...base, status: 'completed', deltaSummary: 'done' }),
    ).toEqual([
      'Task task-1 (type: local_agent) (status: completed) (description: analysis) Delta: done You can check its output using the OutputX tool.',
    ])
    expect(
      build({ ...base, status: 'failed', outputFilePath: '/tmp/failure' }),
    ).toEqual([
      'Task task-1 (type: local_agent) (status: failed) (description: analysis) Read the output file to retrieve the result: /tmp/failure',
    ])
  })

  test('preserves quota formatting order and hook visibility rules', () => {
    const { policy, calls } = createPolicy()
    expect(
      buildAttachmentReminders(
        {
          type: 'output_token_usage',
          turn: 1200,
          session: 3400,
          budget: 2000,
        },
        policy,
      ),
    ).toEqual(['Output tokens \u2014 turn: n1200 / n2000 \u00b7 session: n3400'])
    expect(calls).toEqual([
      ['number', 1200],
      ['number', 2000],
      ['number', 3400],
    ])

    expect(
      build({
        type: 'hook_success',
        hookName: 'startup',
        hookEvent: 'SessionStart',
        content: 'ready',
      }),
    ).toEqual(['startup hook success: ready'])
    expect(
      build({
        type: 'hook_success',
        hookName: 'stop',
        hookEvent: 'Stop',
        content: 'hidden',
      }),
    ).toEqual([])
    expect(
      build({
        type: 'hook_additional_context',
        hookName: 'context',
        content: [],
      }),
    ).toEqual([])
  })

  test('builds catalog deltas and retains the empty-content projection', () => {
    expect(
      build({
        type: 'deferred_tools_delta',
        addedLines: ['- alpha'],
        removedNames: ['beta'],
      }),
    ).toEqual([
      'The following deferred tools are now available via ToolSearch:\n- alpha\n\n' +
        'The following deferred tools are no longer available (their MCP server disconnected). Do not search for them \u2014 ToolSearch will return no match:\nbeta',
    ])
    expect(
      build({
        type: 'agent_listing_delta',
        addedLines: ['- Explore'],
        removedTypes: ['Old'],
        isInitial: true,
        showConcurrencyNote: true,
      })[0],
    ).toContain(
      'Available agent types for the Agent tool:\n- Explore\n\nThe following agent types are no longer available:\n- Old',
    )
    expect(
      build({
        type: 'mcp_instructions_delta',
        addedBlocks: ['server one', 'server two'],
        removedNames: ['old-server'],
      })[0],
    ).toContain('server one\n\nserver two')
    expect(
      build({
        type: 'deferred_tools_delta',
        addedLines: [],
        removedNames: [],
      }),
    ).toEqual([''])
  })

  test('keeps display-only and legacy-compatible attachment variants silent', () => {
    const silentTypes: AttachmentReminderInput['type'][] = [
      'already_read_file',
      'command_permissions',
      'dynamic_skill',
      'edited_image_file',
      'hook_cancelled',
      'hook_error_during_execution',
      'hook_non_blocking_error',
      'hook_permission_decision',
      'hook_system_message',
      'structured_output',
    ]

    for (const type of silentTypes) {
      expect(build({ type } as AttachmentReminderInput)).toEqual([])
    }
  })
})
