import { describe, expect, test } from 'bun:test'
import {
  createOpenWorkspaceSearchResult,
  type WorkspaceSearchResultDependencies,
} from './openWorkspaceSearchResult.js'

function dependencies(
  events: unknown[],
  overrides: Partial<WorkspaceSearchResultDependencies> = {},
): WorkspaceSearchResultDependencies {
  return {
    openFile(filePath, line) {
      events.push(['open', filePath, line])
      return true
    },
    recordSelection(surface, resultCount, opened) {
      events.push(['record', surface, resultCount, opened])
    },
    ...overrides,
  }
}

describe('open workspace search result Application flow', () => {
  test('opens and records a quick-open selection in order', () => {
    const events: unknown[] = []
    const openResult = createOpenWorkspaceSearchResult(
      dependencies(events),
    )

    expect(
      openResult({
        surface: 'quick-open',
        filePath: 'src/index.ts',
        resultCount: 12,
      }),
    ).toBeTrue()
    expect(events).toEqual([
      ['open', 'src/index.ts', undefined],
      ['record', 'quick-open', 12, true],
    ])
  })

  test('forwards a global-search line and records an unavailable editor', () => {
    const events: unknown[] = []
    const openResult = createOpenWorkspaceSearchResult(
      dependencies(events, {
        openFile(filePath, line) {
          events.push(['open:none', filePath, line])
          return false
        },
      }),
    )

    expect(
      openResult({
        surface: 'global-search',
        filePath: 'src/index.ts',
        line: 42,
        resultCount: 7,
      }),
    ).toBeFalse()
    expect(events).toEqual([
      ['open:none', 'src/index.ts', 42],
      ['record', 'global-search', 7, false],
    ])
  })

  test('preserves failure ordering from editor and telemetry ports', () => {
    const openFailure = new Error('editor failed')
    const openEvents: unknown[] = []
    const failedOpen = createOpenWorkspaceSearchResult(
      dependencies(openEvents, {
        openFile() {
          openEvents.push(['open:failed'])
          throw openFailure
        },
      }),
    )

    expect(() =>
      failedOpen({
        surface: 'quick-open',
        filePath: 'file.ts',
        resultCount: 1,
      }),
    ).toThrow(openFailure)
    expect(openEvents).toEqual([['open:failed']])

    const recordFailure = new Error('telemetry failed')
    const recordEvents: unknown[] = []
    const failedRecord = createOpenWorkspaceSearchResult(
      dependencies(recordEvents, {
        recordSelection() {
          recordEvents.push(['record:failed'])
          throw recordFailure
        },
      }),
    )

    expect(() =>
      failedRecord({
        surface: 'global-search',
        filePath: 'file.ts',
        line: 2,
        resultCount: 1,
      }),
    ).toThrow(recordFailure)
    expect(recordEvents).toEqual([
      ['open', 'file.ts', 2],
      ['record:failed'],
    ])
  })

  test('keeps editor, analytics, path, runtime, and UI dependencies out of Application', async () => {
    const source = await Bun.file(
      new URL('./openWorkspaceSearchResult.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('utils/editor')
    expect(source).not.toContain('logEvent')
    expect(source).not.toContain("from 'path")
    expect(source).not.toContain('getCwd')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('react')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('bootstrap/')
  })
})
