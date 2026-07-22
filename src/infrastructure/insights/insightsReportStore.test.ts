import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { createInsightsReportStore } from './insightsReportStore.js'

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map(path =>
      rm(path, { recursive: true, force: true }),
    ),
  )
})

async function createTemporaryHome(): Promise<string> {
  const path = await mkdtemp(join(tmpdir(), 'insights-report-'))
  temporaryDirectories.push(path)
  return path
}

describe('insights report store', () => {
  test('resolves the configured directory lazily and writes report.html', async () => {
    const home = await createTemporaryHome()
    let homeReads = 0
    const store = createInsightsReportStore(() => {
      homeReads++
      return home
    })
    expect(homeReads).toBe(0)

    const reportPath = await store.saveHtmlReport('<html>report</html>')
    expect(reportPath).toBe(join(home, 'usage-data', 'report.html'))
    expect(await readFile(reportPath, 'utf-8')).toBe(
      '<html>report</html>',
    )
  })

  test('attempts a private write after directory creation fails', async () => {
    const events: string[] = []
    const store = createInsightsReportStore(() => '/config', {
      makeDirectory: async path => {
        events.push(`mkdir:${path}`)
        throw new Error('mkdir failed')
      },
      writeUtf8: async (path, content, mode) => {
        events.push(`write:${path}:${content}:${mode.toString(8)}`)
      },
    })

    expect(await store.saveHtmlReport('<html />')).toBe(
      '/config/usage-data/report.html',
    )
    expect(events).toEqual([
      'mkdir:/config/usage-data',
      'write:/config/usage-data/report.html:<html />:600',
    ])
  })

  test('preserves write failures for the command to handle', async () => {
    const store = createInsightsReportStore(() => '/config', {
      makeDirectory: async () => {},
      writeUtf8: async () => {
        throw new Error('write failed')
      },
    })
    await expect(store.saveHtmlReport('<html />')).rejects.toThrow(
      'write failed',
    )
  })
})
