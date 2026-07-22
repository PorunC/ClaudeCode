import { describe, expect, test } from 'bun:test'
import type { InsightResults } from '../../application/insights/insightModels.js'
import { aggregateData } from '../../domain/insights/aggregation.js'
import { renderInsightsReport } from './renderInsightsReport.js'

function reportData() {
  return {
    ...aggregateData([], new Map()),
    total_sessions: 2,
    total_sessions_scanned: 3,
    total_messages: 4,
    date_range: { start: '2026-07-20', end: '2026-07-21' },
    goal_categories: { implement_feature: 2 },
    outcomes: { fully_achieved: 1, not_achieved: 1 },
    satisfaction: { happy: 1, frustrated: 1 },
    message_hours: [9, 9, 17],
  }
}

const insights: InsightResults = {
  at_a_glance: {
    whats_working: 'Safe **bold** summary',
  },
  project_areas: {
    areas: [
      {
        name: '<script>area</script>',
        session_count: 2,
        description: `quotes " ' & brackets <>`,
      },
    ],
  },
  cc_team_improvements: {
    improvements: [{ title: 'Product feedback', detail: 'Improve it' }],
  },
  model_behavior_improvements: {
    improvements: [{ title: 'Model feedback', detail: 'Explain more' }],
  },
}

describe('Insights HTML report presentation', () => {
  test('renders the established document, charts, and escaped model content', () => {
    let serializedValue: unknown
    const html = renderInsightsReport(reportData(), insights, {
      includeTeamFeedback: false,
      stringifyJson: value => {
        serializedValue = value
        return JSON.stringify(value)
      },
    })

    expect(html.startsWith('<!DOCTYPE html>')).toBe(true)
    expect(html).toContain('4 messages across 2 sessions (3 total)')
    expect(html).toContain('Safe <strong>bold</strong> summary')
    expect(html).toContain('&lt;script&gt;area&lt;/script&gt;')
    expect(html).toContain('quotes &quot; &apos; &amp; brackets &lt;&gt;')
    expect(html).not.toContain('<script>area</script>')
    expect(html).toContain('Implement Feature')
    expect(html.indexOf('Not Achieved')).toBeLessThan(
      html.indexOf('Fully Achieved'),
    )
    expect(serializedValue).toEqual({ 9: 2, 17: 1 })
    expect(html).not.toContain('Product Improvements for CC Team')
  })

  test('renders internal feedback only when composition enables it', () => {
    const html = renderInsightsReport(reportData(), insights, {
      includeTeamFeedback: true,
      stringifyJson: JSON.stringify,
    })

    expect(html).toContain('Product Improvements for CC Team')
    expect(html).toContain('Model Behavior Improvements')
    expect(html).toContain('Product feedback')
    expect(html).toContain('Model feedback')
  })
})
