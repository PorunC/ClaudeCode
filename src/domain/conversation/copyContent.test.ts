import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  collectRecentAssistantTexts,
  countTextLines,
  extractCopyCodeBlocks,
  fileExtension,
  getCopySelectionContent,
  resolveCopyTarget,
  type CopyPickerModel,
} from './copyContent.js'

function assistantMessage(
  text: string | null,
  options: { apiError?: boolean } = {},
): Message {
  return {
    type: 'assistant',
    isApiErrorMessage: options.apiError,
    message: {
      content: text
        ? [{ type: 'text', text }]
        : [{ type: 'tool_use', id: 'tool', name: 'Read', input: {} }],
    },
  } as unknown as Message
}

describe('copy content domain', () => {
  test('collects visible assistant text newest-first and caps lookback', () => {
    const messages: Message[] = [
      { type: 'user' } as Message,
      ...Array.from({ length: 22 }, (_, index) =>
        assistantMessage(`response-${index}`),
      ),
      assistantMessage('ignored-error', { apiError: true }),
      assistantMessage(null),
    ]

    const texts = collectRecentAssistantTexts(messages)
    expect(texts).toHaveLength(20)
    expect(texts[0]).toBe('response-21')
    expect(texts[19]).toBe('response-2')
  })

  test('resolves valid, invalid, unavailable, and empty command targets', () => {
    const messages = [
      assistantMessage('older'),
      assistantMessage('latest'),
    ]

    expect(resolveCopyTarget([], undefined)).toEqual({
      kind: 'no-assistant-message',
    })
    expect(resolveCopyTarget(messages, ' zero ')).toEqual({
      kind: 'invalid-age',
      argument: 'zero',
    })
    expect(resolveCopyTarget(messages, '0')).toEqual({
      kind: 'invalid-age',
      argument: '0',
    })
    expect(resolveCopyTarget(messages, '3')).toEqual({
      kind: 'age-unavailable',
      available: 2,
    })
    expect(resolveCopyTarget(messages, ' 2 ')).toEqual({
      kind: 'selected',
      text: 'older',
      messageAge: 1,
    })
  })

  test('extracts fenced code and sanitizes fallback extensions', () => {
    expect(
      extractCopyCodeBlocks(
        'before\n```tsx\nconst value = 1\n```\n```plaintext\ntext\n```',
      ),
    ).toEqual([
      { code: 'const value = 1', lang: 'tsx' },
      { code: 'text', lang: 'plaintext' },
    ])
    expect(fileExtension('tsx')).toBe('.tsx')
    expect(fileExtension('../../etc/passwd')).toBe('.etcpasswd')
    expect(fileExtension('plaintext')).toBe('.txt')
    expect(fileExtension(undefined)).toBe('.txt')
  })

  test('measures lines and maps picker selections to content', () => {
    const model: CopyPickerModel = {
      fullText: 'full\nresponse',
      codeBlocks: [{ code: 'const x = 1', lang: 'ts' }],
      messageAge: 0,
    }

    expect(countTextLines('')).toBe(1)
    expect(countTextLines('a\n')).toBe(2)
    expect(getCopySelectionContent(model, 'full')).toEqual({
      text: 'full\nresponse',
      filename: 'response.md',
    })
    expect(getCopySelectionContent(model, 'always')).toEqual({
      text: 'full\nresponse',
      filename: 'response.md',
    })
    expect(getCopySelectionContent(model, 0)).toEqual({
      text: 'const x = 1',
      filename: 'copy.ts',
      blockIndex: 0,
    })
  })
})
