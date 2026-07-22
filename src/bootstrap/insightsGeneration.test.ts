import { describe, expect, test } from 'bun:test'
import { createInsightsGenerationRuntime } from './insightsGeneration.js'

describe('Insights generation composition', () => {
  test('forwards one explicit dependency set to both application use cases', async () => {
    const calls: string[] = []
    const runtime = createInsightsGenerationRuntime({
      query: {
        run: async (prompt, model, maxOutputTokens) => {
          calls.push(`${model}:${maxOutputTokens}:${prompt.slice(0, 12)}`)
          return '{}'
        },
      },
      getAnalysisModel: () => 'analysis-model',
      getInsightsModel: () => 'insights-model',
      parseJson: text => JSON.parse(text),
      stringifyJson: value => JSON.stringify(value),
      formatError: error => String(error),
      reportError: message => calls.push(`error:${message}`),
      includeInternalSections: false,
    })

    const facets = await runtime.extractFacets(
      {
        date: '2026-07-20',
        messages: [],
        value: 0,
        created: new Date('2026-07-20T00:00:00.000Z'),
        modified: new Date('2026-07-20T00:01:00.000Z'),
        firstPrompt: '',
        messageCount: 0,
        isSidechain: false,
        sessionId: 'session-a',
      },
      'session-a',
    )
    expect(facets).toBeNull()

    const insights = await runtime.generateInsights(
      {
        total_sessions: 0,
        sessions_with_facets: 0,
        date_range: { start: '', end: '' },
        total_messages: 0,
        total_duration_hours: 0,
        total_input_tokens: 0,
        total_output_tokens: 0,
        tool_counts: {},
        languages: {},
        git_commits: 0,
        git_pushes: 0,
        projects: {},
        goal_categories: {},
        outcomes: {},
        satisfaction: {},
        helpfulness: {},
        session_types: {},
        friction: {},
        success: {},
        session_summaries: [],
        total_interruptions: 0,
        total_tool_errors: 0,
        tool_error_categories: {},
        user_response_times: [],
        median_response_time: 0,
        avg_response_time: 0,
        sessions_using_task_agent: 0,
        sessions_using_mcp: 0,
        sessions_using_web_search: 0,
        sessions_using_web_fetch: 0,
        total_lines_added: 0,
        total_lines_removed: 0,
        total_files_modified: 0,
        days_active: 0,
        messages_per_day: 0,
        message_hours: [],
        multi_clauding: {
          overlap_events: 0,
          sessions_involved: 0,
          user_messages_during: 0,
        },
      },
      new Map(),
    )

    expect(Object.keys(insights).sort()).toEqual([
      'at_a_glance',
      'friction_analysis',
      'fun_ending',
      'interaction_style',
      'on_the_horizon',
      'project_areas',
      'suggestions',
      'what_works',
    ])
    expect(calls.some(call => call.startsWith('analysis-model:4096'))).toBe(true)
    expect(calls.filter(call => call.startsWith('insights-model:')).length).toBe(8)
  })
})
