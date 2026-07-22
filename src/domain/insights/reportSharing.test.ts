import { describe, expect, test } from 'bun:test'
import {
  buildInsightsReportShareTarget,
  formatInsightsReportTimestamp,
} from './reportSharing.js'

describe('insights report sharing target', () => {
  test('preserves the restored timestamp and endpoint formats', () => {
    const timestamp = formatInsightsReportTimestamp(
      new Date('2026-07-22T21:30:45.000Z'),
    )
    expect(timestamp).toBe('20260722_213045')
    expect(buildInsightsReportShareTarget('alice', timestamp)).toEqual({
      filename: 'alice_insights_20260722_213045.html',
      s3Path:
        's3://anthropic-serve/atamkin/cc-user-reports/alice_insights_20260722_213045.html',
      s3Url:
        'https://s3-frontend.infra.ant.dev/anthropic-serve/atamkin/cc-user-reports/alice_insights_20260722_213045.html',
    })
  })
})
