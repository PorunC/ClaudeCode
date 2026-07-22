import { describe, expect, test } from 'bun:test'
import { openInteractiveWorkspaceSearchResult } from './workspaceSearchResult.js'
import { createWorkspaceSearchResultOpener } from './workspaceSearchResultComposition.js'

async function source(path: string): Promise<string> {
  return (
    await Bun.file(new URL(path, import.meta.url)).text()
  ).split('//# sourceMappingURL=')[0]!
}

describe('workspace search result Bootstrap composition', () => {
  test('loads one production opener', () => {
    expect(openInteractiveWorkspaceSearchResult).toBeFunction()
  })

  test('keeps concrete editor and analytics loading behind the established gate', async () => {
    const [gateSource, compositionSource] = await Promise.all([
      source('./workspaceSearchResult.ts'),
      source('./workspaceSearchResultComposition.ts'),
    ])
    const gate = gateSource.indexOf("feature('QUICK_SEARCH')")
    const composition = gateSource.indexOf(
      "require(\n        './workspaceSearchResultComposition.js'",
    )

    expect(gate).toBeGreaterThanOrEqual(0)
    expect(composition).toBeGreaterThan(gate)
    expect(gateSource).not.toContain(
      "from '../infrastructure/editor/workspaceFileEditor.js'",
    )
    expect(gateSource).not.toContain(
      "from '../services/analytics/index.js'",
    )
    expect(compositionSource).toContain(
      'openFile: openWorkspaceFileInExternalEditor',
    )
    expect(compositionSource).toContain('recordEvent: logEvent')
  })

  test('preserves exact selection events and payloads', () => {
    const events: unknown[] = []
    const openResult = createWorkspaceSearchResultOpener({
      openFile(filePath, line) {
        events.push(['open', filePath, line])
        return line === undefined
      },
      recordEvent(event, payload) {
        events.push(['event', event, payload])
      },
    })

    expect(
      openResult({
        surface: 'quick-open',
        filePath: 'quick.ts',
        resultCount: 5,
      }),
    ).toBeTrue()
    expect(
      openResult({
        surface: 'global-search',
        filePath: 'global.ts',
        line: 9,
        resultCount: 11,
      }),
    ).toBeFalse()
    expect(events).toEqual([
      ['open', 'quick.ts', undefined],
      [
        'event',
        'tengu_quick_open_select',
        { result_count: 5, opened_editor: true },
      ],
      ['open', 'global.ts', 9],
      [
        'event',
        'tengu_global_search_select',
        { result_count: 11, opened_editor: false },
      ],
    ])
  })

  test('injects one opener through launch, REPL, PromptInput, and dialogs', async () => {
    const [launcher, dialogs, resume, repl, prompt, quick, global] =
      await Promise.all([
        source('../replLauncher.tsx'),
        source('../dialogLaunchers.tsx'),
        source('../screens/ResumeConversation.tsx'),
        source('../screens/REPL.tsx'),
        source('../components/PromptInput/PromptInput.tsx'),
        source('../components/QuickOpenDialog.tsx'),
        source('../components/GlobalSearchDialog.tsx'),
      ])
    const productionProp =
      'openWorkspaceSearchResult={openInteractiveWorkspaceSearchResult}'

    expect(launcher).toContain(productionProp)
    expect(dialogs).toContain(productionProp)
    expect(resume).toContain(
      'openWorkspaceSearchResult={openWorkspaceSearchResult}',
    )
    expect(repl).toContain(
      'openWorkspaceSearchResult={openWorkspaceSearchResult}',
    )
    expect(prompt).toContain(
      '<QuickOpenDialog onDone={() => setShowQuickOpen(false)} onInsert={insertWithSpacing} openWorkspaceSearchResult={openWorkspaceSearchResult}',
    )
    expect(prompt).toContain(
      '<GlobalSearchDialog onDone={() => setShowGlobalSearch(false)} onInsert={insertWithSpacing} openWorkspaceSearchResult={openWorkspaceSearchResult}',
    )
    expect(quick).toContain("surface: 'quick-open'")
    expect(global).toContain("surface: 'global-search'")
  })

  test('removes concrete editor launch and selection telemetry from both dialogs', async () => {
    const [quick, global, prompt] = await Promise.all([
      source('../components/QuickOpenDialog.tsx'),
      source('../components/GlobalSearchDialog.tsx'),
      source('../components/PromptInput/PromptInput.tsx'),
    ])

    for (const dialog of [quick, global]) {
      expect(dialog).not.toContain('openFileInExternalEditor')
    }
    expect(quick).not.toContain('tengu_quick_open_select')
    expect(global).not.toContain('tengu_global_search_select')
    expect(prompt).toContain("if (feature('QUICK_SEARCH'))")
  })
})
