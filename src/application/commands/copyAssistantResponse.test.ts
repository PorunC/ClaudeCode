import { describe, expect, test } from 'bun:test'
import type { CopyPickerModel } from '../../domain/conversation/copyContent.js'
import {
  createCopyAssistantResponseUseCase,
  type CopyAssistantResponseDependencies,
} from './copyAssistantResponse.js'

function createDependencies(
  events: unknown[],
  options: { enabled?: boolean; writeError?: unknown } = {},
): CopyAssistantResponseDependencies {
  let enabled = options.enabled ?? false
  return {
    isFullResponseCopyEnabled: () => {
      events.push('config')
      return enabled
    },
    enableFullResponseCopy: () => {
      events.push('enable')
      enabled = true
    },
    copyToClipboard: async text => {
      events.push(['clipboard', text])
    },
    writeToFile: async (text, filename) => {
      events.push(['write', text, filename])
      if (options.writeError) throw options.writeError
      return `/tmp/claude/${filename}`
    },
    trackCopy: properties => {
      events.push(['track', properties])
    },
  }
}

const pickerModel: CopyPickerModel = {
  fullText: 'full response',
  codeBlocks: [{ code: 'const x = 1', lang: 'ts' }],
  messageAge: 2,
}

describe('copy assistant response application flow', () => {
  test('copies a response immediately and preserves side-effect order', async () => {
    const events: unknown[] = []
    const useCase = createCopyAssistantResponseUseCase(
      createDependencies(events),
    )

    expect(await useCase.prepare('plain\nresponse', 1)).toEqual({
      kind: 'copied',
      delivery: {
        characterCount: 14,
        lineCount: 2,
        filePath: '/tmp/claude/response.md',
      },
    })
    expect(events).toEqual([
      'config',
      [
        'track',
        { always: false, block_count: 0, message_age: 1 },
      ],
      ['clipboard', 'plain\nresponse'],
      ['write', 'plain\nresponse', 'response.md'],
    ])
  })

  test('keeps clipboard success when fallback file writing fails', async () => {
    const events: unknown[] = []
    const useCase = createCopyAssistantResponseUseCase(
      createDependencies(events, { writeError: new Error('disk') }),
    )

    expect(await useCase.prepare('plain', 0)).toEqual({
      kind: 'copied',
      delivery: { characterCount: 5, lineCount: 1 },
    })
  })

  test('returns picker data without copying when fenced blocks are selectable', async () => {
    const events: unknown[] = []
    const useCase = createCopyAssistantResponseUseCase(
      createDependencies(events),
    )
    const markdown = '```ts\nconst x = 1\n```'

    expect(await useCase.prepare(markdown, 2)).toEqual({
      kind: 'selection-required',
      model: {
        fullText: markdown,
        codeBlocks: [{ code: 'const x = 1', lang: 'ts' }],
        messageAge: 2,
      },
    })
    expect(events).toEqual(['config'])
  })

  test('skips the picker for fenced blocks when full-response copy is enabled', async () => {
    const events: unknown[] = []
    const useCase = createCopyAssistantResponseUseCase(
      createDependencies(events, { enabled: true }),
    )

    expect(await useCase.prepare('```ts\nconst x = 1\n```', 2)).toMatchObject({
      kind: 'copied',
      delivery: { filePath: '/tmp/claude/response.md' },
    })
    expect(events.slice(0, 2)).toEqual([
      'config',
      [
        'track',
        { always: true, block_count: 1, message_age: 2 },
      ],
    ])
  })

  test('copies selected code with telemetry and sanitized filename', async () => {
    const events: unknown[] = []
    const useCase = createCopyAssistantResponseUseCase(
      createDependencies(events),
    )

    expect(await useCase.copySelection(pickerModel, 0)).toEqual({
      delivery: {
        characterCount: 11,
        lineCount: 1,
        filePath: '/tmp/claude/copy.ts',
      },
      preferenceSaved: false,
    })
    expect(events).toEqual([
      [
        'track',
        {
          selected_block: 0,
          block_count: 1,
          message_age: 2,
        },
      ],
      ['clipboard', 'const x = 1'],
      ['write', 'const x = 1', 'copy.ts'],
    ])
  })

  test('saves the always preference before tracking and copying', async () => {
    const events: unknown[] = []
    const useCase = createCopyAssistantResponseUseCase(
      createDependencies(events),
    )

    expect(await useCase.copySelection(pickerModel, 'always')).toMatchObject({
      preferenceSaved: true,
    })
    expect(events).toEqual([
      'config',
      'enable',
      [
        'track',
        { block_count: 1, always: true, message_age: 2 },
      ],
      ['clipboard', 'full response'],
      ['write', 'full response', 'response.md'],
    ])
  })

  test('reports explicit write success and failure after telemetry', async () => {
    const successEvents: unknown[] = []
    const success = createCopyAssistantResponseUseCase(
      createDependencies(successEvents),
    )
    expect(await success.writeSelection(pickerModel, 'full')).toEqual({
      kind: 'written',
      filePath: '/tmp/claude/response.md',
    })
    expect(successEvents[0]).toEqual([
      'track',
      {
        selected_block: undefined,
        block_count: 1,
        message_age: 2,
        write_shortcut: true,
      },
    ])

    const failure = createCopyAssistantResponseUseCase(
      createDependencies([], { writeError: 'disk failed' }),
    )
    expect(await failure.writeSelection(pickerModel, 0)).toEqual({
      kind: 'failed',
      error: 'disk failed',
    })
  })
})
