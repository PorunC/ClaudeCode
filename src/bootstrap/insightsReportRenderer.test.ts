import { describe, expect, test } from 'bun:test'
import type { InsightResults } from '../application/insights/insightModels.js'
import { aggregateData } from '../domain/insights/aggregation.js'
import { createInsightsReportRenderer } from './insightsReportRenderer.js'

describe('Insights report renderer composition', () => {
  test('evaluates the team-feedback gate for every report render', () => {
    let includeTeamFeedback = false
    let stringifyCalls = 0
    const render = createInsightsReportRenderer({
      isTeamFeedbackEnabled: () => includeTeamFeedback,
      stringifyJson: value => {
        stringifyCalls++
        return JSON.stringify(value)
      },
    })
    const data = aggregateData([], new Map())
    const insights: InsightResults = {
      cc_team_improvements: {
        improvements: [{ title: 'Product', detail: 'Improve it' }],
      },
    }

    expect(render(data, insights)).not.toContain('Product Improvements for CC Team')
    includeTeamFeedback = true
    expect(render(data, insights)).toContain('Product Improvements for CC Team')
    expect(stringifyCalls).toBe(2)
  })

  test('keeps gate and slow-operation composition out of Presentation', async () => {
    const [commandSource, rendererSource, presentationSource] =
      await Promise.all([
        Bun.file(new URL('../commands/insights.ts', import.meta.url)).text(),
        Bun.file(new URL('./insightsReportRenderer.ts', import.meta.url)).text(),
        Bun.file(
          new URL('../presentation/insights/renderInsightsReport.ts', import.meta.url),
        ).text(),
      ])

    expect(commandSource).toContain('renderComposedInsightsReport')
    expect(commandSource).not.toContain('<!DOCTYPE html>')
    expect(rendererSource).toContain('insightsContext.isAnt')
    expect(rendererSource).toContain('jsonStringify')
    expect(presentationSource).not.toContain('insightsContext')
    expect(presentationSource).not.toContain('process.env')
    expect(presentationSource).not.toContain('jsonStringify')
  })
})
