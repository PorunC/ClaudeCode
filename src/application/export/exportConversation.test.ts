import { describe, expect, test } from 'bun:test'
import {
  createExportConversationUseCase,
  type ExportCompletion,
  type ExportConversationDependencies,
} from './exportConversation.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<ExportConversationDependencies<string[], string[]>> = {},
): ExportConversationDependencies<string[], string[]> {
  return {
    renderConversation: async (messages, tools) => {
      events.push(['render', messages, tools])
      return 'rendered conversation'
    },
    extractFirstPrompt: messages => {
      events.push(['prompt', messages])
      return 'First prompt'
    },
    now: () => {
      events.push(['clock'])
      return new Date(2026, 0, 2, 3, 4, 5)
    },
    resolveFilePath: filename => {
      events.push(['resolve', filename])
      return `/workspace/${filename}`
    },
    writeFile: (filePath, content) => {
      events.push(['write', filePath, content])
    },
    copyToClipboard: async content => {
      events.push(['copy', content])
    },
    ...overrides,
  }
}

describe('export conversation application use case', () => {
  test('renders before inspecting arguments and skips prompt/date for direct export', async () => {
    const events: unknown[] = []
    const useCase = createExportConversationUseCase(
      createDependencies(events),
    )
    const args = {
      trim() {
        events.push(['trim'])
        return 'report.md'
      },
    } as unknown as string

    await expect(
      useCase.prepare(['messages'], ['tools'], args, result => {
        events.push(['complete', result])
      }),
    ).resolves.toEqual({ kind: 'complete' })
    expect(events).toEqual([
      ['render', ['messages'], ['tools']],
      ['trim'],
      ['resolve', 'report.txt'],
      ['write', '/workspace/report.txt', 'rendered conversation'],
      [
        'complete',
        { type: 'file-saved', filePath: '/workspace/report.txt' },
      ],
    ])
  })

  test('lets path resolution errors escape before the write try/catch', async () => {
    const events: unknown[] = []
    const useCase = createExportConversationUseCase(
      createDependencies(events, {
        resolveFilePath: () => {
          events.push(['resolve'])
          throw new Error('cwd unavailable')
        },
      }),
    )

    await expect(
      useCase.prepare([], [], 'report', result => {
        events.push(['complete', result])
      }),
    ).rejects.toThrow('cwd unavailable')
    expect(events).toEqual([
      ['render', [], []],
      ['resolve'],
    ])
  })

  test('reports write errors and preserves success callback failure behavior', async () => {
    const writeError = new Error('disk full')
    const writeEvents: unknown[] = []
    const failedWrite = createExportConversationUseCase(
      createDependencies(writeEvents, {
        writeFile: () => {
          throw writeError
        },
      }),
    )
    await failedWrite.prepare([], [], 'report', result => {
      writeEvents.push(['complete', result])
    })
    expect(writeEvents.at(-1)).toEqual([
      'complete',
      { type: 'file-failed', error: writeError },
    ])

    const callbackError = new Error('completion failed')
    const callbackResults: ExportCompletion[] = []
    const successfulWrite = createExportConversationUseCase(
      createDependencies([]),
    )
    await successfulWrite.prepare([], [], 'report', result => {
      callbackResults.push(result)
      if (result.type === 'file-saved') throw callbackError
    })
    expect(callbackResults).toEqual([
      { type: 'file-saved', filePath: '/workspace/report.txt' },
      { type: 'file-failed', error: callbackError },
    ])
  })

  test('prepares dialog data in render, prompt, then clock order', async () => {
    const events: unknown[] = []
    const useCase = createExportConversationUseCase(
      createDependencies(events),
    )
    await expect(
      useCase.prepare(['messages'], ['tools'], '   ', result => {
        events.push(['complete', result])
      }),
    ).resolves.toEqual({
      kind: 'dialog',
      content: 'rendered conversation',
      defaultFilename: '2026-01-02-030405-first-prompt.txt',
    })
    expect(events).toEqual([
      ['render', ['messages'], ['tools']],
      ['prompt', ['messages']],
      ['clock'],
    ])
  })

  test('copies before completion and propagates clipboard or completion errors', async () => {
    const events: unknown[] = []
    const useCase = createExportConversationUseCase(
      createDependencies(events),
    )
    await useCase.copyToClipboard('content', result => {
      events.push(['complete', result])
    })
    expect(events).toEqual([
      ['copy', 'content'],
      ['complete', { type: 'copied' }],
    ])

    const clipboardFailure = createExportConversationUseCase(
      createDependencies([], {
        copyToClipboard: async () => {
          throw new Error('clipboard unavailable')
        },
      }),
    )
    await expect(
      clipboardFailure.copyToClipboard('content', () => {}),
    ).rejects.toThrow('clipboard unavailable')

    await expect(
      useCase.copyToClipboard('content', () => {
        throw new Error('completion failed')
      }),
    ).rejects.toThrow('completion failed')
  })
})
