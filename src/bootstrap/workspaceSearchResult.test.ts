import { describe, expect, test } from 'bun:test'
import { parseWorkspaceSearchLine } from '../application/search/searchWorkspaceContent.js'
import { parseRipgrepLine } from '../components/GlobalSearchDialog.js'
import { interactiveWorkspaceSearchRuntime } from './workspaceSearch.js'
import { openInteractiveWorkspaceSearchResult } from './workspaceSearchResult.js'
import { createWorkspaceSearchResultOpener } from './workspaceSearchResultComposition.js'

async function source(path: string): Promise<string> {
  return (
    await Bun.file(new URL(path, import.meta.url)).text()
  ).split('//# sourceMappingURL=')[0]!
}

describe('workspace search Bootstrap composition', () => {
  test('preserves the historical ripgrep parser facade', () => {
    expect(parseRipgrepLine).toBe(parseWorkspaceSearchLine)
  })

  test('preserves the result opener facade on the composed runtime', () => {
    expect(openInteractiveWorkspaceSearchResult).toBeFunction()
    expect(openInteractiveWorkspaceSearchResult).toBe(
      interactiveWorkspaceSearchRuntime.openResult,
    )
  })

  test('keeps all concrete search effects behind one established gate', async () => {
    const [gateSource, compositionSource, resultSource] =
      await Promise.all([
        source('./workspaceSearch.ts'),
        source('./workspaceSearchComposition.ts'),
        source('./workspaceSearchResultComposition.ts'),
      ])
    const gate = gateSource.indexOf("feature('QUICK_SEARCH')")
    const composition = gateSource.indexOf(
      "require(\n        './workspaceSearchComposition.js'",
    )

    expect(gate).toBeGreaterThanOrEqual(0)
    expect(composition).toBeGreaterThan(gate)
    expect(gateSource).not.toContain(
      "from '../infrastructure/editor/workspaceFileEditor.js'",
    )
    expect(gateSource).not.toContain(
      "from '../infrastructure/search/workspaceFilePreview.js'",
    )
    expect(gateSource).not.toContain(
      "from '../infrastructure/search/workspaceContentSearch.js'",
    )
    expect(gateSource).not.toContain(
      "from '../services/analytics/index.js'",
    )
    expect(compositionSource).toContain(
      'readFileRange: readWorkspaceFilePreviewRange',
    )
    expect(compositionSource).toContain(
      'openResult: openComposedWorkspaceSearchResult',
    )
    expect(compositionSource).toContain(
      'searchContent: createSearchWorkspaceContent(',
    )
    expect(compositionSource).toContain(
      'workspaceContentSearchInfrastructure',
    )
    expect(compositionSource).toContain('searchFiles: (partialPath')
    expect(compositionSource).toContain('hookHelperCommandRuntime')
    expect(resultSource).toContain(
      'openFile: openWorkspaceFileInExternalEditor',
    )
    expect(resultSource).toContain('recordEvent: logEvent')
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

  test('injects one runtime through launch, REPL, PromptInput, and dialogs', async () => {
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
      'workspaceSearchRuntime={interactiveWorkspaceSearchRuntime}'

    expect(launcher).toContain(productionProp)
    expect(dialogs).toContain(productionProp)
    expect(resume).toContain(
      'workspaceSearchRuntime={workspaceSearchRuntime}',
    )
    expect(repl).toContain(
      'workspaceSearchRuntime={workspaceSearchRuntime}',
    )
    expect(prompt).toContain(
      '<QuickOpenDialog onDone={() => setShowQuickOpen(false)} onInsert={insertWithSpacing} workspaceSearchRuntime={workspaceSearchRuntime}',
    )
    expect(prompt).toContain(
      '<GlobalSearchDialog onDone={() => setShowGlobalSearch(false)} onInsert={insertWithSpacing} workspaceSearchRuntime={workspaceSearchRuntime}',
    )
    expect(quick).toContain("surface: 'quick-open'")
    expect(global).toContain("surface: 'global-search'")
  })

  test('removes editor, preview file IO, and selection telemetry from both dialogs', async () => {
    const [quick, global, prompt] = await Promise.all([
      source('../components/QuickOpenDialog.tsx'),
      source('../components/GlobalSearchDialog.tsx'),
      source('../components/PromptInput/PromptInput.tsx'),
    ])

    for (const dialog of [quick, global]) {
      expect(dialog).not.toContain('openFileInExternalEditor')
      expect(dialog).not.toContain('readFileInRange')
    }
    expect(quick).not.toContain('getCwd')
    expect(quick).not.toContain('generateFileSuggestions')
    expect(quick).not.toContain('useHookHelperCommandRuntime')
    expect(quick).not.toContain('tengu_quick_open_select')
    expect(global).not.toContain('tengu_global_search_select')
    expect(global).not.toContain('ripGrepStream')
    expect(global).not.toContain('relativePath')
    expect(global).not.toContain('getCwd')
    expect(quick).toContain('content: "(preview unavailable)"')
    expect(global).toContain('content: "(preview unavailable)"')
    expect(quick).toContain('.loadPreview({')
    expect(quick).toContain('.searchFiles(')
    expect(global).toContain('.loadPreview({')
    expect(global).toContain('.searchContent({')
    expect(global).toContain(
      'parseWorkspaceSearchLine as parseRipgrepLine',
    )
    expect(prompt).toContain("if (feature('QUICK_SEARCH'))")
  })
})
