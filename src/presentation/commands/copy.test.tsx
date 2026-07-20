import { describe, expect, test } from 'bun:test'
import { isValidElement } from 'react'
import type {
  CopyAssistantResponseUseCase,
  CopyPreparationResult,
} from '../../application/commands/copyAssistantResponse.js'
import type { Message } from '../../types/message.js'
import {
  CopyPicker,
  formatCopyDelivery,
  formatCopyWriteResult,
  runCopyCommand,
  type CopyPickerProps,
} from './copy.js'

function assistantMessage(text: string): Message {
  return {
    type: 'assistant',
    message: { content: [{ type: 'text', text }] },
  } as unknown as Message
}

function useCasePreparing(
  result: CopyPreparationResult,
  events: unknown[],
): CopyAssistantResponseUseCase {
  return {
    prepare: async (text, age) => {
      events.push(['prepare', text, age])
      return result
    },
    copySelection: async () => {
      throw new Error('not used')
    },
    writeSelection: async () => {
      throw new Error('not used')
    },
  }
}

describe('copy command presentation', () => {
  test('preserves empty, invalid, and unavailable output', async () => {
    const scenarios: Array<[Message[], string | undefined, string]> = [
      [[], undefined, 'No assistant message to copy'],
      [
        [assistantMessage('latest')],
        'zero',
        'Usage: /copy [N] where N is 1 (latest), 2, 3, \u2026 Got: zero',
      ],
      [
        [assistantMessage('latest')],
        '2',
        'Only 1 assistant message available to copy',
      ],
    ]

    for (const [messages, args, output] of scenarios) {
      const events: unknown[] = []
      const unused = useCasePreparing(
        {
          kind: 'copied',
          delivery: { characterCount: 0, lineCount: 1 },
        },
        events,
      )
      await expect(
        runCopyCommand(
          unused,
          (message, options) =>
            events.push(['done', message, options]),
          messages,
          args,
        ),
      ).resolves.toBeNull()
      expect(events).toEqual([['done', output, undefined]])
    }
  })

  test('formats immediate copy output after selecting the requested age', async () => {
    const events: unknown[] = []
    const useCase = useCasePreparing(
      {
        kind: 'copied',
        delivery: {
          characterCount: 5,
          lineCount: 1,
          filePath: '/tmp/response.md',
        },
      },
      events,
    )

    await runCopyCommand(
      useCase,
      (message, options) => events.push(['done', message, options]),
      [assistantMessage('older'), assistantMessage('newer')],
      '2',
    )
    expect(events).toEqual([
      ['prepare', 'older', 1],
      [
        'done',
        'Copied to clipboard (5 characters, 1 lines)\nAlso written to /tmp/response.md',
        undefined,
      ],
    ])
  })

  test('injects picker model and use case without performing IO in UI construction', async () => {
    const events: unknown[] = []
    const model = {
      fullText: '```ts\ncode\n```',
      codeBlocks: [{ code: 'code', lang: 'ts' }],
      messageAge: 0,
    }
    const useCase = useCasePreparing(
      { kind: 'selection-required', model },
      events,
    )
    const onDone = () => {}

    const result = await runCopyCommand(
      useCase,
      onDone,
      [assistantMessage(model.fullText)],
      undefined,
    )
    expect(isValidElement<CopyPickerProps>(result)).toBe(true)
    if (!isValidElement<CopyPickerProps>(result)) {
      throw new Error('expected copy picker')
    }
    expect(result.type).toBe(CopyPicker)
    expect(result.props).toEqual({
      copyResponse: useCase,
      model,
      onDone,
    })
  })

  test('preserves delivery and explicit-write formatting', () => {
    expect(
      formatCopyDelivery({ characterCount: 4, lineCount: 2 }),
    ).toBe('Copied to clipboard (4 characters, 2 lines)')
    expect(
      formatCopyWriteResult({ kind: 'written', filePath: '/tmp/copy.ts' }),
    ).toBe('Written to /tmp/copy.ts')
    expect(
      formatCopyWriteResult({
        kind: 'failed',
        error: new Error('disk failed'),
      }),
    ).toBe('Failed to write file: disk failed')
    expect(
      formatCopyWriteResult({ kind: 'failed', error: 'unknown' }),
    ).toBe('Failed to write file: unknown')
  })
})
