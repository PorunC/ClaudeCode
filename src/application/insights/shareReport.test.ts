import { describe, expect, test } from 'bun:test'
import { createShareInsightsReport } from './shareReport.js'

describe('share insights report', () => {
  test('evaluates time then username and uploads the generated target', () => {
    const events: string[] = []
    const share = createShareInsightsReport({
      now: () => {
        events.push('now')
        return new Date('2026-07-22T21:30:45.000Z')
      },
      getUsername: () => {
        events.push('username')
        return 'alice'
      },
      uploadReport: (localPath, s3Path) => {
        events.push(`upload:${localPath}:${s3Path}`)
      },
    })

    const result = share('/tmp/report.html')
    expect(result.kind).toBe('uploaded')
    expect(result.target.s3Url).toContain('alice_insights_20260722_213045')
    expect(events).toEqual([
      'now',
      'username',
      'upload:/tmp/report.html:s3://anthropic-serve/atamkin/cc-user-reports/alice_insights_20260722_213045.html',
    ])
  })

  test('turns only uploader failures into a fallback result', () => {
    const share = createShareInsightsReport({
      now: () => new Date('2026-07-22T21:30:45.000Z'),
      getUsername: () => 'alice',
      uploadReport: () => {
        throw new Error('ff failed')
      },
    })

    expect(share('/tmp/report.html')).toEqual({
      kind: 'upload-failed',
      target: {
        filename: 'alice_insights_20260722_213045.html',
        s3Path:
          's3://anthropic-serve/atamkin/cc-user-reports/alice_insights_20260722_213045.html',
        s3Url:
          'https://s3-frontend.infra.ant.dev/anthropic-serve/atamkin/cc-user-reports/alice_insights_20260722_213045.html',
      },
    })
  })
})
