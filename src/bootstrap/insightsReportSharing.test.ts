import { describe, expect, test } from 'bun:test'
import type { ShareInsightsReportResult } from '../application/insights/shareReport.js'
import type { InsightsReportSharingComposition } from './insightsReportSharing.js'
import { createInsightsReportSharingRuntime } from './insightsReportSharing.js'

function createComposition(
  events: string[],
  userType: () => string | undefined,
): InsightsReportSharingComposition {
  return {
    getUserType: userType,
    getUsername: () => {
      events.push('username')
      return 'alice'
    },
    now: () => {
      events.push('now')
      return new Date('2026-07-22T21:30:45.000Z')
    },
    uploadReport: (localPath, s3Path) => {
      events.push(`upload:${localPath}:${s3Path}`)
    },
  }
}

describe('insights report sharing composition', () => {
  test('does not evaluate upload dependencies for external users', () => {
    const events: string[] = []
    const runtime = createInsightsReportSharingRuntime(
      createComposition(events, () => 'external'),
    )
    expect(runtime.shareReport('/tmp/report.html')).toEqual({
      kind: 'disabled',
    })
    expect(events).toEqual([])
  })

  test('evaluates the dynamic gate before sharing for internal users', () => {
    const events: string[] = []
    let userType = 'ant'
    const runtime = createInsightsReportSharingRuntime(
      createComposition(events, () => userType),
    )
    const result: ShareInsightsReportResult | { kind: 'disabled' } =
      runtime.shareReport('/tmp/report.html')
    expect(result.kind).toBe('uploaded')
    userType = 'external'
    expect(runtime.shareReport('/tmp/report.html')).toEqual({
      kind: 'disabled',
    })
    expect(events).toHaveLength(3)
  })

  test('keeps process details and target construction out of the command', async () => {
    const commandSource = await Bun.file(
      new URL('../commands/insights.ts', import.meta.url),
    ).text()
    expect(commandSource).not.toContain("from 'child_process'")
    expect(commandSource).not.toContain('execFileSync')
    expect(commandSource).not.toContain('anthropic-serve/atamkin')
    expect(commandSource).toContain(
      'insightsReportSharingRuntime.shareReport(htmlPath)',
    )
    expect(commandSource).toContain(
      'Automatic upload failed. Are you on the boron namespace?',
    )
  })
})
