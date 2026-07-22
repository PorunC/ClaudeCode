import { describe, expect, test } from 'bun:test'
import { openInteractiveTranscriptInExternalEditor } from './transcriptExternalEditor.js'

async function source(path: string): Promise<string> {
  return (
    await Bun.file(new URL(path, import.meta.url)).text()
  ).split('//# sourceMappingURL=')[0]!
}

describe('transcript external editor Bootstrap composition', () => {
  test('loads one composed production function', () => {
    expect(openInteractiveTranscriptInExternalEditor).toBeFunction()
  })

  test('binds rendering, terminal, temporary-file, filesystem, and editor adapters', async () => {
    const composition = await source('./transcriptExternalEditor.ts')

    expect(composition).toContain('createOpenTranscriptInExternalEditor')
    expect(composition).toContain(
      'getRenderColumns: getTranscriptExternalEditorColumns',
    )
    expect(composition).toContain(
      'renderConversation: renderMessagesToPlainText',
    )
    expect(composition).toContain(
      'createFilePath: createTranscriptExternalEditorFilePath',
    )
    expect(composition).toContain(
      'writeFile: writeTranscriptExternalEditorFile',
    )
    expect(composition).toContain(
      'openFile: openTranscriptExternalEditorFile',
    )
  })

  test('injects the function through launch, resume, and REPL boundaries', async () => {
    const [launcher, dialogs, resume, repl] = await Promise.all([
      source('../replLauncher.tsx'),
      source('../dialogLaunchers.tsx'),
      source('../screens/ResumeConversation.tsx'),
      source('../screens/REPL.tsx'),
    ])
    const productionProp =
      'openTranscriptInExternalEditor={openInteractiveTranscriptInExternalEditor}'

    expect(launcher).toContain(productionProp)
    expect(dialogs).toContain(productionProp)
    expect(resume).toContain(
      'openTranscriptInExternalEditor={openTranscriptInExternalEditor}',
    )
    expect(repl).toContain(
      'await openTranscriptInExternalEditor(deferredMessages, tools)',
    )
  })

  test('keeps interaction state and exact output in UI while removing bottom-layer IO', async () => {
    const repl = await source('../screens/REPL.tsx')

    expect(repl).toContain('if (editorRenderingRef.current) return')
    expect(repl).toContain('const gen = editorGenRef.current')
    expect(repl).toContain(
      'setStatus(`rendering ${deferredMessages.length} messages…`)',
    )
    expect(repl).toContain(
      'opened ? `opening ${filePath}` : `wrote ${filePath} · no $VISUAL/$EDITOR set`',
    )
    expect(repl).toContain(
      'setStatus(`render failed: ${e instanceof Error ? e.message : String(e)}`)',
    )
    expect(repl).toContain(
      "editorTimerRef.current = setTimeout(s => s(''), 4000, setEditorStatus)",
    )
    expect(repl).not.toContain("from 'fs/promises'")
    expect(repl).not.toContain("from 'os'")
    expect(repl).not.toContain('renderMessagesToPlainText')
    expect(repl).not.toContain('openFileInExternalEditor')
    expect(repl).not.toContain('process.stdout.columns')
    expect(repl).not.toContain('cc-transcript-')
    expect(repl).not.toContain('join(tmpdir()')
  })
})
