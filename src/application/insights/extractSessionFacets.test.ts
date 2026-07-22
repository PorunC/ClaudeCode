import { describe, expect, test } from 'bun:test'
import type { LogOption } from '../../types/logs.js'
import {
  extractSessionFacets,
  type FacetExtractionDependencies,
} from './extractSessionFacets.js'

function createLog(messages: LogOption['messages']): LogOption {
  return {
    date: '2026-07-20',
    messages,
    value: 0,
    created: new Date('2026-07-20T00:00:00.000Z'),
    modified: new Date('2026-07-20T00:30:00.000Z'),
    firstPrompt: 'build a feature',
    messageCount: messages.length,
    isSidechain: false,
    sessionId: 'session-a',
    projectPath: '/workspace/project',
  }
}

function validFacetJson(): string {
  return JSON.stringify({
    underlying_goal: 'Ship a feature',
    goal_categories: { implement_feature: 1 },
    outcome: 'fully_achieved',
    user_satisfaction_counts: { satisfied: 1 },
    claude_helpfulness: 'very_helpful',
    session_type: 'single_task',
    friction_counts: {},
    friction_detail: '',
    primary_success: 'correct_code_edits',
    brief_summary: 'Feature shipped',
  })
}

function dependencies(
  run: FacetExtractionDependencies['query']['run'],
  errors: string[] = [],
): FacetExtractionDependencies {
  return {
    query: { run },
    getAnalysisModel: () => 'analysis-model',
    parseJson: text => JSON.parse(text),
    formatError: error => String(error),
    reportError: message => errors.push(message),
  }
}

describe('extractSessionFacets application use case', () => {
  test('formats a short transcript and validates the model response', async () => {
    let prompt = ''
    let model = ''
    let maxTokens = 0
    const result = await extractSessionFacets(
      createLog([
        {
          type: 'user',
          sessionId: 'session-a',
          timestamp: '2026-07-20T00:00:00.000Z',
          message: { content: 'Please build this' },
        },
      ] as LogOption['messages']),
      'session-a',
      dependencies(async (receivedPrompt, receivedModel, receivedMaxTokens) => {
        prompt = receivedPrompt
        model = receivedModel
        maxTokens = receivedMaxTokens
        return `prefix ${validFacetJson()} suffix`
      }),
    )

    expect(result?.session_id).toBe('session-a')
    expect(result?.underlying_goal).toBe('Ship a feature')
    expect(prompt).toContain('Session: session-')
    expect(prompt).toContain('[User]: Please build this')
    expect(model).toBe('analysis-model')
    expect(maxTokens).toBe(4096)
  })

  test('summarizes long transcripts in parallel before extracting facets', async () => {
    const calls: number[] = []
    const messages = Array.from({ length: 100 }, (_, index) => ({
      type: 'user',
      sessionId: 'session-a',
      timestamp: `2026-07-20T00:${String(index % 60).padStart(2, '0')}:00.000Z`,
      message: { content: `message ${index} ${'x'.repeat(500)}` },
    })) as LogOption['messages']
    let extractionPrompt = ''

    const result = await extractSessionFacets(
      createLog(messages),
      'session-a',
      dependencies(async (prompt, _model, maxTokens) => {
        calls.push(maxTokens)
        if (maxTokens === 4096) {
          extractionPrompt = prompt
          return validFacetJson()
        }
        return 'chunk summary'
      }),
    )

    expect(result?.session_id).toBe('session-a')
    expect(calls.filter(tokens => tokens === 500).length).toBeGreaterThan(1)
    expect(calls.at(-1)).toBe(4096)
    expect(extractionPrompt).toContain('[Long session -')
  })

  test('reports model failures and returns null without leaking I/O into the use case', async () => {
    const errors: string[] = []
    const result = await extractSessionFacets(
      createLog([]),
      'session-a',
      dependencies(async () => {
        throw new Error('model unavailable')
      }, errors),
    )

    expect(result).toBeNull()
    expect(errors).toEqual(['Facet extraction failed: Error: model unavailable'])
  })
})
