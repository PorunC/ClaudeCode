import { expect, test } from 'bun:test'
import { createReportUploader, type ReportUploaderSystem } from './reportUploader.js'

test('invokes ff with the established copy arguments and timeout', () => {
  const calls: unknown[] = []
  const system: ReportUploaderSystem = {
    runFile: (file, args, options) => {
      calls.push({ file, args, options })
    },
  }
  createReportUploader(system).uploadReport(
    '/tmp/report.html',
    's3://bucket/report.html',
  )
  expect(calls).toEqual([
    {
      file: 'ff',
      args: ['cp', '/tmp/report.html', 's3://bucket/report.html'],
      options: { timeout: 60000, stdio: 'pipe' },
    },
  ])
})
