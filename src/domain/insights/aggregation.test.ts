import { describe, expect, test } from 'bun:test'
import type { LogOption } from '../../types/logs.js'
import {
  aggregateData,
  deduplicateSessionBranches,
  deduplicateSessionMetas,
  detectMultiClauding,
  getLanguageFromPath,
  logToSessionMeta,
} from './aggregation.js'
import type { SessionFacets, SessionMeta } from './sessionModels.js'

function createLog(
  messages: LogOption['messages'] = [],
  overrides: Partial<LogOption> = {},
): LogOption {
  return {
    date: '2026-07-20',
    messages,
    value: 0,
    created: new Date('2026-07-20T12:00:00.000Z'),
    modified: new Date('2026-07-20T12:30:00.000Z'),
    firstPrompt: 'build the feature',
    messageCount: messages.length,
    isSidechain: false,
    sessionId: 'session-a',
    projectPath: '/workspace/project',
    ...overrides,
  }
}

function createMeta(overrides: Partial<SessionMeta> = {}): SessionMeta {
  return {
    session_id: 'session-a',
    project_path: '/workspace/project',
    start_time: '2026-07-20T00:00:00.000Z',
    duration_minutes: 60,
    user_message_count: 3,
    assistant_message_count: 2,
    tool_counts: { Edit: 1 },
    languages: { TypeScript: 1 },
    git_commits: 1,
    git_pushes: 0,
    input_tokens: 10,
    output_tokens: 5,
    first_prompt: 'build the feature',
    user_interruptions: 1,
    user_response_times: [2],
    tool_errors: 1,
    tool_error_categories: { 'Edit Failed': 1 },
    uses_task_agent: true,
    uses_mcp: false,
    uses_web_search: false,
    uses_web_fetch: false,
    lines_added: 4,
    lines_removed: 1,
    files_modified: 2,
    message_hours: [9],
    user_message_timestamps: [
      '2026-07-20T00:00:00.000Z',
      '2026-07-20T00:10:00.000Z',
    ],
    ...overrides,
  }
}

function createFacets(
  overrides: Partial<SessionFacets> = {},
): SessionFacets {
  return {
    session_id: 'session-a',
    underlying_goal: 'Ship a feature',
    goal_categories: { implement_feature: 2, ignored_zero: 0 },
    outcome: 'fully_achieved',
    user_satisfaction_counts: { satisfied: 1 },
    claude_helpfulness: 'very_helpful',
    session_type: 'iterative_refinement',
    friction_counts: { tool_failed: 1 },
    friction_detail: 'One edit failed',
    primary_success: 'correct_code_edits',
    brief_summary: 'Feature shipped',
    ...overrides,
  }
}

describe('Insights session aggregation', () => {
  test('maps file extensions without consulting the filesystem', () => {
    expect(getLanguageFromPath('/tmp/FILE.TSX')).toBe('TypeScript')
    expect(getLanguageFromPath('/tmp/README')).toBeNull()
  })

  test('derives cacheable session metadata from a loaded transcript', () => {
    const messages = [
      {
        type: 'assistant',
        sessionId: 'session-a',
        timestamp: '2026-07-20T12:00:00.000Z',
        message: {
          usage: { input_tokens: 10, output_tokens: 5 },
          content: [
            {
              type: 'tool_use',
              name: 'Edit',
              input: {
                file_path: '/tmp/source.ts',
                old_string: 'old\n',
                new_string: 'new\nextra\n',
              },
            },
            {
              type: 'tool_use',
              name: 'Write',
              input: { file_path: '/tmp/script.py', content: 'one\ntwo' },
            },
            {
              type: 'tool_use',
              name: 'Bash',
              input: { command: 'git commit -m test && git push' },
            },
            { type: 'tool_use', name: 'Agent', input: {} },
            { type: 'tool_use', name: 'mcp__server__call', input: {} },
            { type: 'tool_use', name: 'WebSearch', input: {} },
            { type: 'tool_use', name: 'WebFetch', input: {} },
          ],
        },
      },
      {
        type: 'user',
        sessionId: 'session-a',
        timestamp: '2026-07-20T12:00:10.000Z',
        message: { content: 'continue [Request interrupted by user' },
      },
      {
        type: 'user',
        sessionId: 'session-a',
        timestamp: '2026-07-20T12:00:11.000Z',
        message: {
          content: [
            {
              type: 'tool_result',
              is_error: true,
              content: 'Process exited with exit code 1',
            },
          ],
        },
      },
    ] as LogOption['messages']

    const meta = logToSessionMeta(createLog(messages))

    expect(meta).toMatchObject({
      session_id: 'session-a',
      project_path: '/workspace/project',
      duration_minutes: 30,
      user_message_count: 1,
      assistant_message_count: 1,
      tool_counts: {
        Edit: 1,
        Write: 1,
        Bash: 1,
        Agent: 1,
        mcp__server__call: 1,
        WebSearch: 1,
        WebFetch: 1,
      },
      languages: { TypeScript: 1, Python: 1 },
      git_commits: 1,
      git_pushes: 1,
      input_tokens: 10,
      output_tokens: 5,
      user_interruptions: 1,
      user_response_times: [10],
      tool_errors: 1,
      tool_error_categories: { 'Command Failed': 1 },
      uses_task_agent: true,
      uses_mcp: true,
      uses_web_search: true,
      uses_web_fetch: true,
      lines_added: 4,
      lines_removed: 1,
      files_modified: 2,
      user_message_timestamps: ['2026-07-20T12:00:10.000Z'],
    })
    expect(meta.message_hours).toHaveLength(1)
  })

  test('keeps the branch with the most user messages, then longest duration', () => {
    const shortLog = createLog([], { firstPrompt: 'short' })
    const longLog = createLog([], { firstPrompt: 'long' })
    const otherLog = createLog([], {
      sessionId: 'session-b',
      firstPrompt: 'other',
    })

    const deduplicated = deduplicateSessionBranches([
      { log: shortLog, meta: createMeta({ user_message_count: 2 }) },
      {
        log: longLog,
        meta: createMeta({ user_message_count: 3, duration_minutes: 10 }),
      },
      {
        log: shortLog,
        meta: createMeta({ user_message_count: 3, duration_minutes: 5 }),
      },
      {
        log: otherLog,
        meta: createMeta({ session_id: 'session-b' }),
      },
    ])

    expect(deduplicated).toHaveLength(2)
    expect(deduplicated[0]?.log.firstPrompt).toBe('long')
    expect(deduplicated[1]?.meta.session_id).toBe('session-b')

    const deduplicatedMetas = deduplicateSessionMetas([
      createMeta({ user_message_count: 2 }),
      createMeta({ user_message_count: 3, duration_minutes: 10 }),
      createMeta({ user_message_count: 3, duration_minutes: 5 }),
      createMeta({ session_id: 'session-b' }),
    ])
    expect(
      deduplicatedMetas.map(meta => [
        meta.session_id,
        meta.user_message_count,
        meta.duration_minutes,
      ]),
    ).toEqual([
      ['session-a', 3, 10],
      ['session-b', 3, 60],
    ])
  })

  test('detects an A-B-A switch only inside the restored 30-minute window', () => {
    expect(
      detectMultiClauding([
        {
          session_id: 'a',
          user_message_timestamps: [
            '2026-07-20T00:00:00.000Z',
            '2026-07-20T00:10:00.000Z',
          ],
        },
        {
          session_id: 'b',
          user_message_timestamps: ['2026-07-20T00:05:00.000Z'],
        },
        {
          session_id: 'c',
          user_message_timestamps: [
            '2026-07-20T01:00:00.000Z',
            '2026-07-20T01:40:00.000Z',
          ],
        },
      ]),
    ).toEqual({
      overlap_events: 1,
      sessions_involved: 2,
      user_messages_during: 3,
    })
  })

  test('preserves aggregation defaults, ordering, and upper-median behavior', () => {
    const sessions = [
      createMeta(),
      createMeta({
        session_id: 'session-b',
        project_path: '/workspace/other',
        start_time: '2026-07-21T00:05:00.000Z',
        duration_minutes: 30,
        user_message_count: 2,
        tool_counts: { Bash: 2 },
        languages: { Shell: 2 },
        git_commits: 0,
        git_pushes: 1,
        input_tokens: 20,
        output_tokens: 15,
        user_interruptions: 0,
        user_response_times: [6],
        tool_errors: 0,
        tool_error_categories: {},
        uses_task_agent: false,
        uses_mcp: true,
        uses_web_search: true,
        uses_web_fetch: true,
        lines_added: 2,
        lines_removed: 0,
        files_modified: 1,
        message_hours: [17],
        user_message_timestamps: ['2026-07-20T00:05:00.000Z'],
      }),
    ]
    const facets = new Map([['session-a', createFacets()]])

    const aggregated = aggregateData(sessions, facets)

    expect(aggregated).toMatchObject({
      total_sessions: 2,
      sessions_with_facets: 1,
      date_range: { start: '2026-07-20', end: '2026-07-21' },
      total_messages: 5,
      total_duration_hours: 1.5,
      total_input_tokens: 30,
      total_output_tokens: 20,
      tool_counts: { Edit: 1, Bash: 2 },
      languages: { TypeScript: 1, Shell: 2 },
      git_commits: 1,
      git_pushes: 1,
      goal_categories: { implement_feature: 2 },
      outcomes: { fully_achieved: 1 },
      satisfaction: { satisfied: 1 },
      helpfulness: { very_helpful: 1 },
      session_types: { iterative_refinement: 1 },
      friction: { tool_failed: 1 },
      success: { correct_code_edits: 1 },
      total_interruptions: 1,
      total_tool_errors: 1,
      user_response_times: [2, 6],
      median_response_time: 6,
      avg_response_time: 4,
      sessions_using_task_agent: 1,
      sessions_using_mcp: 1,
      sessions_using_web_search: 1,
      sessions_using_web_fetch: 1,
      total_lines_added: 6,
      total_lines_removed: 1,
      total_files_modified: 3,
      days_active: 2,
      messages_per_day: 2.5,
      message_hours: [9, 17],
      multi_clauding: {
        overlap_events: 1,
        sessions_involved: 2,
        user_messages_during: 3,
      },
    })
    expect(aggregated.session_summaries[0]).toEqual({
      id: 'session-',
      date: '2026-07-20',
      summary: 'build the feature',
      goal: 'Ship a feature',
    })

    expect(aggregateData([], new Map())).toMatchObject({
      total_sessions: 0,
      date_range: { start: '', end: '' },
      messages_per_day: 0,
      median_response_time: 0,
      avg_response_time: 0,
    })
  })
})
