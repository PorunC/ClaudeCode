import { describe, expect, test } from 'bun:test'
import { aggregateData } from '../../domain/insights/aggregation.js'
import type { SessionFacets } from '../../domain/insights/sessionModels.js'
import {
  generateParallelInsights,
  type ParallelInsightsDependencies,
} from './generateParallelInsights.js'

function facets(): Map<string, SessionFacets> {
  return new Map([
    [
      'session-a',
      {
        session_id: 'session-a',
        underlying_goal: 'Ship a feature',
        goal_categories: { implement_feature: 1 },
        outcome: 'fully_achieved',
        user_satisfaction_counts: { satisfied: 1 },
        claude_helpfulness: 'very_helpful',
        session_type: 'single_task',
        friction_counts: { tool_failed: 1 },
        friction_detail: 'A command failed',
        primary_success: 'correct_code_edits',
        brief_summary: 'Feature shipped',
        user_instructions_to_claude: ['Run tests'],
      },
    ],
  ])
}

function dependencies(
  includeInternalSections: boolean,
  run: ParallelInsightsDependencies['query']['run'],
  errors: string[] = [],
): ParallelInsightsDependencies {
  return {
    query: { run },
    getInsightsModel: () => 'insights-model',
    parseJson: text => JSON.parse(text),
    stringifyJson: (value, _replacer, space) => JSON.stringify(value, null, space),
    formatError: error => String(error),
    reportError: message => errors.push(message),
    includeInternalSections,
  }
}

describe('generateParallelInsights application use case', () => {
  test('runs base sections concurrently, then generates at-a-glance from them', async () => {
    let active = 0
    let maxActive = 0
    const prompts: string[] = []
    let serializedSpace: number | undefined
    const result = await generateParallelInsights(
      aggregateData([], new Map()),
      facets(),
      dependencies(false, async (prompt, model, maxTokens) => {
        expect(model).toBe('insights-model')
        expect(maxTokens).toBe(8192)
        prompts.push(prompt)
        active++
        maxActive = Math.max(maxActive, active)
        await new Promise(resolve => setTimeout(resolve, 0))
        active--
        return JSON.stringify({ narrative: 'Generated section' })
      }),
    )

    expect(maxActive).toBeGreaterThan(1)
    expect(prompts).toHaveLength(8)
    expect(prompts[0]).toContain('Feature shipped')
    expect(prompts[0]).toContain('A command failed')
    expect(result.project_areas).toEqual({ narrative: 'Generated section' })
    expect(result.at_a_glance).toEqual({ narrative: 'Generated section' })
    expect(serializedSpace).toBeUndefined()
  })

  test('includes internal sections only when the composed load gate is true', async () => {
    const run = async (prompt: string) => {
      if (prompt.includes('RESPOND WITH ONLY A VALID JSON OBJECT')) {
        return JSON.stringify({ ok: true })
      }
      return '{}'
    }

    const external = await generateParallelInsights(
      aggregateData([], new Map()),
      new Map(),
      dependencies(false, run),
    )
    const internal = await generateParallelInsights(
      aggregateData([], new Map()),
      new Map(),
      dependencies(true, run),
    )

    expect(external.cc_team_improvements).toBeUndefined()
    expect(external.model_behavior_improvements).toBeUndefined()
    expect(internal.cc_team_improvements).toEqual({ ok: true })
    expect(internal.model_behavior_improvements).toEqual({ ok: true })
  })

  test('classifies model failures through the injected error sink', async () => {
    const errors: string[] = []
    const result = await generateParallelInsights(
      aggregateData([], new Map()),
      new Map(),
      dependencies(
        false,
        async prompt => {
          if (prompt.includes('project areas')) throw new Error('offline')
          return '{}'
        },
        errors,
      ),
    )

    expect(result.project_areas).toBeUndefined()
    expect(errors).toContain('project_areas failed: Error: offline')
  })
})
