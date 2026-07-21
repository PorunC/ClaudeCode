import { expect, test } from 'bun:test'
import { isValidElement } from 'react'
import { BLACK_CIRCLE } from '../../constants/figures.js'
import {
  projectBriefAttachments,
  renderBriefToolResultMessage,
  renderToolUseMessage,
} from './BriefToolResult.js'

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node)
  }
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (isValidElement<Record<string, unknown>>(node)) {
    return collectText(node.props.children)
  }
  return ''
}

const dependencies = {
  getDisplayPath: (path: string) => `display:${path}`,
  formatTimestamp: (sentAt: string) => `time:${sentAt}`,
}

test('Brief presentation preserves empty, transcript, chat, and default layouts', () => {
  expect(renderToolUseMessage()).toBe('')
  expect(
    renderBriefToolResultMessage(
      { message: '' },
      [],
      undefined,
      dependencies,
    ),
  ).toBeNull()

  const transcript = renderBriefToolResultMessage(
    { message: 'transcript body' },
    [],
    { isTranscriptMode: true, isBriefOnly: true },
    dependencies,
  )
  expect(collectText(transcript)).toBe(`${BLACK_CIRCLE}transcript body`)

  const chat = renderBriefToolResultMessage(
    {
      message: 'chat body',
      sentAt: '2026-07-22T10:00:00.000Z',
    },
    [],
    { isBriefOnly: true },
    dependencies,
  )
  expect(collectText(chat)).toBe(
    'Claude time:2026-07-22T10:00:00.000Zchat body',
  )

  const ordinary = renderBriefToolResultMessage(
    { message: 'ordinary body' },
    [],
    undefined,
    dependencies,
  )
  expect(collectText(ordinary)).toBe('ordinary body')
})

test('Brief attachment projection uses injected paths and preserves labels and sizes', () => {
  expect(
    projectBriefAttachments(
      [
        { path: '/tmp/image.png', size: 1536, isImage: true },
        { path: '/tmp/report.txt', size: 9, isImage: false },
      ],
      dependencies.getDisplayPath,
    ),
  ).toEqual([
    {
      path: '/tmp/image.png',
      kind: '[image]',
      displayPath: 'display:/tmp/image.png',
      size: '1.5KB',
    },
    {
      path: '/tmp/report.txt',
      kind: '[file]',
      displayPath: 'display:/tmp/report.txt',
      size: '9 bytes',
    },
  ])
})
