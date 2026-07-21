import { describe, expect, test } from 'bun:test'
import { isValidElement } from 'react'
import type { MemoryFolderOptionsUseCase } from '../../application/memory/buildMemoryFolderOptions.js'
import type { MemoryFileOptionsUseCase } from '../../application/memory/buildMemoryFileOptions.js'
import type { MemoryEditorUseCase } from '../../application/memory/editMemoryFile.js'
import type { MemoryFileSelectionQuery } from '../../application/memory/memoryFileSelection.js'
import type { MemorySelectorUseCase } from '../../application/memory/memoryFileSelector.js'
import {
  createMemoryCommandCall,
  formatMemoryEditResult,
  MemoryCommand,
  reportMemoryEditResult,
  type MemoryCommandProps,
} from './memory.js'

describe('/memory presentation', () => {
  test('preserves editor hints and failure formatting', () => {
    expect(
      formatMemoryEditResult({
        kind: 'opened',
        displayPath: '~/.claude/CLAUDE.md',
        editor: { source: '$VISUAL', value: 'code' },
      }),
    ).toEqual({
      message:
        'Opened memory file at ~/.claude/CLAUDE.md\n\n> Using $VISUAL="code". To change editor, set $EDITOR or $VISUAL environment variable.',
      options: { display: 'system' },
    })
    expect(
      formatMemoryEditResult({
        kind: 'opened',
        displayPath: './CLAUDE.md',
        editor: { source: 'default', value: '' },
      }),
    ).toEqual({
      message:
        'Opened memory file at ./CLAUDE.md\n\n> To use a different editor, set the $EDITOR or $VISUAL environment variable.',
      options: { display: 'system' },
    })
    expect(
      formatMemoryEditResult({ kind: 'failed', error: 'failure' }),
    ).toEqual({ message: 'Error opening memory file: failure' })
  })

  test('prepares before returning the injected memory dialog', async () => {
    const events: string[] = []
    const memoryEditor: MemoryEditorUseCase = {
      prepare: async () => {
        events.push('prepare')
      },
      open: async () => {
        throw new Error('not used until selection')
      },
    }
    const memorySelector: MemorySelectorUseCase = {
      getInitialPath: () => '',
      rememberPath: () => {},
      select: () => {},
      openFolder: () => {},
      toggleAutoMemory: () => {},
      toggleAutoDream: () => {},
      isAutoMemoryEnabled: () => true,
      isAutoDreamEnabled: () => false,
      readLastConsolidatedAt: async () => 0,
    }
    const memoryFiles: MemoryFileSelectionQuery = {
      getFiles: async () => [],
      getUserMemoryPath: () => '/home/user/.claude/CLAUDE.md',
      getProjectMemoryPath: () => '/workspace/CLAUDE.md',
      getDisplayPath: path => path,
      isProjectInGitRepo: () => true,
    }
    const memoryFileOptions: MemoryFileOptionsUseCase = {
      build: () => [],
    }
    const memoryFolderOptions: MemoryFolderOptionsUseCase = {
      list: () => [],
    }
    const onDone = () => {}
    const call = createMemoryCommandCall(
      memoryEditor,
      memorySelector,
      memoryFiles,
      memoryFileOptions,
      memoryFolderOptions,
    )
    const result = await call(onDone, {} as never, '')

    expect(isValidElement<MemoryCommandProps>(result)).toBe(true)
    if (!isValidElement<MemoryCommandProps>(result)) {
      throw new Error('expected memory command')
    }
    expect(result.type).toBe(MemoryCommand)
    expect(result.props).toEqual({
      memoryEditor,
      memoryFolderOptions,
      memoryFileOptions,
      memoryFiles,
      memorySelector,
      onDone,
    })
    expect(events).toEqual(['prepare'])
  })

  test('preserves success and failure onDone argument counts', () => {
    const calls: unknown[][] = []
    const onDone = (...args: unknown[]) => {
      calls.push(args)
    }
    reportMemoryEditResult(
      {
        kind: 'opened',
        displayPath: './CLAUDE.md',
        editor: { source: 'default', value: '' },
      },
      onDone,
    )
    reportMemoryEditResult(
      { kind: 'failed', error: 'failure' },
      onDone,
    )

    expect(calls[0]).toHaveLength(2)
    expect(calls[0]?.[1]).toEqual({ display: 'system' })
    expect(calls[1]).toEqual(['Error opening memory file: failure'])
  })
})
