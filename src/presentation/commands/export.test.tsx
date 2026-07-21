import { describe, expect, test } from 'bun:test'
import { isValidElement } from 'react'
import type { ExportConversationUseCase } from '../../application/export/exportConversation.js'
import {
  ExportDialog,
  type ExportDialogProps,
} from '../../components/ExportDialog.js'
import type { Tools } from '../../Tool.js'
import type { Message } from '../../types/message.js'
import {
  createExportCommandCall,
  formatExportCompletion,
} from './export.js'

describe('/export presentation', () => {
  test('formats every completion result with historical output', () => {
    expect(formatExportCompletion({ type: 'copied' })).toBe(
      'Conversation copied to clipboard',
    )
    expect(
      formatExportCompletion({
        type: 'file-saved',
        filePath: '/workspace/report.txt',
      }),
    ).toBe('Conversation exported to: /workspace/report.txt')
    expect(
      formatExportCompletion({
        type: 'file-failed',
        error: new Error('disk full'),
      }),
    ).toBe('Failed to export conversation: disk full')
    expect(
      formatExportCompletion({ type: 'file-failed', error: 'failure' }),
    ).toBe('Failed to export conversation: Unknown error')
  })

  test('returns null after direct export and supplies the exact command inputs', async () => {
    const events: unknown[] = []
    const messages = [] as Message[]
    const tools = [] as Tools
    const useCase: ExportConversationUseCase<Message[], Tools> = {
      prepare: async (receivedMessages, receivedTools, args, complete) => {
        events.push([
          'prepare',
          receivedMessages,
          receivedTools,
          args,
        ])
        complete({ type: 'file-saved', filePath: '/workspace/report.txt' })
        return { kind: 'complete' }
      },
      copyToClipboard: async () => {
        throw new Error('not used')
      },
      saveToFile: () => {
        throw new Error('not used')
      },
    }
    const call = createExportCommandCall(useCase)

    await expect(
      call(
        (message, options) => events.push(['done', message, options]),
        { messages, options: { tools } } as never,
        ' report.md ',
      ),
    ).resolves.toBeNull()
    expect(events).toEqual([
      ['prepare', messages, tools, ' report.md '],
      [
        'done',
        'Conversation exported to: /workspace/report.txt',
        undefined,
      ],
    ])
  })

  test('injects dialog actions and forwards only completion messages', async () => {
    const events: unknown[] = []
    const useCase: ExportConversationUseCase<Message[], Tools> = {
      prepare: async () => ({
        kind: 'dialog',
        content: 'rendered conversation',
        defaultFilename: 'default.txt',
      }),
      copyToClipboard: async (content, complete) => {
        events.push(['copy', content])
        complete({ type: 'copied' })
      },
      saveToFile: (filename, content, complete) => {
        events.push(['save', filename, content])
        complete({
          type: 'file-saved',
          filePath: `/workspace/${filename}`,
        })
      },
    }
    const call = createExportCommandCall(useCase)
    const result = await call(
      (message, options) => events.push(['done', message, options]),
      { messages: [], options: { tools: [] } } as never,
      '',
    )

    expect(isValidElement<ExportDialogProps>(result)).toBe(true)
    if (!isValidElement<ExportDialogProps>(result)) {
      throw new Error('expected export dialog')
    }
    expect(result.type).toBe(ExportDialog)
    expect(result.props.defaultFilename).toBe('default.txt')

    await result.props.copyConversation()
    result.props.saveConversation('chosen.md')
    result.props.onDone({ success: false, message: 'Export cancelled' })
    expect(events).toEqual([
      ['copy', 'rendered conversation'],
      ['done', 'Conversation copied to clipboard', undefined],
      ['save', 'chosen.md', 'rendered conversation'],
      [
        'done',
        'Conversation exported to: /workspace/chosen.md',
        undefined,
      ],
      ['done', 'Export cancelled', undefined],
    ])
  })
})
