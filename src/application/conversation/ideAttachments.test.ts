import { describe, expect, test } from 'bun:test'
import {
  getOpenedFileFromIDE,
  getSelectedLinesFromIDE,
  type IdeAttachmentDependencies,
} from './ideAttachments.js'

type AppState = { toolPermissionContext: { denied?: boolean } }
type Context = { getAppState(): AppState }

const context: Context = {
  getAppState: () => ({ toolPermissionContext: {} }),
}

function dependencies(
  overrides: Partial<IdeAttachmentDependencies<Context, AppState, string>> = {},
): IdeAttachmentDependencies<Context, AppState, string> {
  return {
    getIdeName: () => 'VSCode',
    isFileReadDenied: (_path, permissions) =>
      (permissions as AppState['toolPermissionContext']).denied === true,
    getDisplayPath: path => `relative:${path}`,
    getNestedMemoryAttachments: async () => ['nested-memory'],
    ...overrides,
  }
}

describe('IDE attachment application flow', () => {
  test('projects selected lines with stable line bounds and display path', () => {
    expect(
      getSelectedLinesFromIDE(
        {
          lineStart: 3,
          lineCount: 2,
          text: 'selected',
          filePath: '/project/file.ts',
        },
        context,
        dependencies(),
      ),
    ).toEqual([
      {
        type: 'selected_lines_in_ide',
        ideName: 'VSCode',
        lineStart: 3,
        lineEnd: 4,
        filename: '/project/file.ts',
        content: 'selected',
        displayPath: 'relative:/project/file.ts',
      },
    ])
  })

  test('short-circuits unavailable or denied selections', async () => {
    expect(
      getSelectedLinesFromIDE(
        { lineCount: 1, filePath: '/project/file.ts' },
        context,
        dependencies({ getIdeName: () => null }),
      ),
    ).toEqual([])
    expect(
      getSelectedLinesFromIDE(
        {
          lineStart: 1,
          lineCount: 1,
          text: 'selected',
          filePath: '/project/file.ts',
        },
        {
          getAppState: () => ({ toolPermissionContext: { denied: true } }),
        },
        dependencies(),
      ),
    ).toEqual([])
    await expect(
      getOpenedFileFromIDE(
        { lineCount: 1, filePath: '/project/file.ts', text: 'selected' },
        context,
        dependencies(),
      ),
    ).resolves.toEqual([])
  })

  test('preserves nested memory ordering before the opened-file marker', async () => {
    const calls: string[] = []
    const result = await getOpenedFileFromIDE(
      { lineCount: 0, filePath: '/project/file.ts' },
      context,
      dependencies({
        getNestedMemoryAttachments: async path => {
          calls.push(path)
          return ['nested-one', 'nested-two']
        },
      }),
    )
    expect(result).toEqual([
      'nested-one',
      'nested-two',
      { type: 'opened_file_in_ide', filename: '/project/file.ts' },
    ])
    expect(calls).toEqual(['/project/file.ts'])
  })
})
