import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import type React from 'react'
import { Byline } from '../../components/design-system/Byline.js'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'
import { FallbackToolUseRejectedMessage } from '../../components/FallbackToolUseRejectedMessage.js'
import { Message as MessageComponent } from '../../components/Message.js'
import {
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseProgressMessage,
  renderToolUseRejectedMessage,
  type SkillPresentationDependencies,
  type SkillPresentationProgressMessage,
} from './SkillToolResult.js'

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (isValidElement<Record<string, unknown>>(node)) {
    return collectText(node.props.children)
  }
  return ''
}

function findElementsByType(
  node: unknown,
  type: unknown,
): React.ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) {
    return node.flatMap(child => findElementsByType(child, type))
  }
  if (!isValidElement<Record<string, unknown>>(node)) return []
  const matches = node.type === type ? [node] : []
  return matches.concat(findElementsByType(node.props.children, type))
}

const dependencies: SkillPresentationDependencies = {
  plural: (count, word) => (count === 1 ? word : `${word}s`),
}

function progressMessage(
  uuid: string,
  toolUseId: string,
): SkillPresentationProgressMessage {
  return {
    uuid,
    data: {
      message: {
        type: 'assistant',
        uuid: `message-${uuid}`,
        message: {
          content: [
            {
              type: 'tool_use',
              id: toolUseId,
              name: 'Read',
              input: {},
            },
          ],
        },
      } as never,
    },
  }
}

test('Skill presentation preserves inline and forked result messages', () => {
  const plain = renderToolResultMessage(
    { success: true, commandName: 'review', status: 'inline' },
    dependencies,
  )
  expect(findElementsByType(plain, Byline)[0]?.props.children).toEqual([
    'Successfully loaded skill',
  ])

  const detailed = renderToolResultMessage(
    {
      success: true,
      commandName: 'review',
      status: 'inline',
      allowedTools: ['Read', 'Grep'],
      model: 'sonnet',
    },
    dependencies,
  )
  expect(findElementsByType(detailed, Byline)[0]?.props.children).toEqual([
    'Successfully loaded skill',
    '2 tools allowed',
    'sonnet',
  ])

  const forked = renderToolResultMessage(
    {
      success: true,
      commandName: 'review',
      status: 'forked',
      agentId: 'agent-1',
      result: 'done',
    },
    dependencies,
  )
  expect(findElementsByType(forked, Byline)[0]?.props.children).toEqual([
    'Done',
  ])
})

test('Skill presentation preserves command display names', () => {
  expect(
    renderToolUseMessage({}, { commands: [] }),
  ).toBeNull()
  expect(
    renderToolUseMessage(
      { skill: 'review' },
      {
        commands: [
          { name: 'review', loadedFrom: 'commands_DEPRECATED' },
        ],
      },
    ),
  ).toBe('/review')
  expect(
    renderToolUseMessage(
      { skill: 'review' },
      { commands: [{ name: 'review', loadedFrom: 'skills' }] },
    ),
  ).toBe('review')
  expect(
    renderToolUseMessage({ skill: 'unknown' }, { commands: [] }),
  ).toBe('unknown')
})

test('Skill presentation preserves initialization and bounded progress', () => {
  expect(
    collectText(
      renderToolUseProgressMessage(
        [],
        { tools: [] as never, verbose: false },
        dependencies,
      ),
    ),
  ).toBe('Initializing…')

  const progressMessages = [
    progressMessage('one', 'tool-1'),
    progressMessage('two', 'tool-2'),
    progressMessage('three', 'tool-3'),
    progressMessage('four', 'tool-4'),
  ]
  const compact = renderToolUseProgressMessage(
    progressMessages,
    { tools: [] as never, verbose: false },
    dependencies,
  )
  const compactMessages = findElementsByType(compact, MessageComponent)
  expect(compactMessages).toHaveLength(3)
  expect(compactMessages.map(message => message.props.message)).toEqual(
    progressMessages.slice(-3).map(message => message.data.message),
  )
  expect(collectText(compact)).toContain('+1 more tool use')
  expect(
    compactMessages[0]?.props.inProgressToolUseIDs,
  ).toEqual(new Set(['tool-1', 'tool-2', 'tool-3', 'tool-4']))
  expect(compactMessages[0]?.props).toMatchObject({
    addMargin: false,
    commands: [],
    verbose: false,
    progressMessagesForMessage: [],
    shouldAnimate: false,
    shouldShowDot: false,
    style: 'condensed',
    isTranscriptMode: false,
    isStatic: true,
  })

  const verbose = renderToolUseProgressMessage(
    progressMessages,
    { tools: [] as never, verbose: true },
    dependencies,
  )
  expect(findElementsByType(verbose, MessageComponent)).toHaveLength(4)
  expect(collectText(verbose)).not.toContain('more tool')
})

test('Skill presentation preserves rejected and error composition', () => {
  const options = {
    progressMessagesForMessage: [] as SkillPresentationProgressMessage[],
    tools: [] as never,
    verbose: false,
  }
  const rejected = renderToolUseRejectedMessage(
    { skill: 'review' },
    options,
    dependencies,
  )
  expect(collectText(rejected)).toBe('Initializing…')
  expect(findElementsByType(rejected, FallbackToolUseRejectedMessage)).toHaveLength(1)

  const error = renderToolUseErrorMessage('failed', options, dependencies)
  expect(collectText(error)).toBe('Initializing…')
  expect(findElementsByType(error, FallbackToolUseErrorMessage)[0]?.props).toMatchObject({
    result: 'failed',
    verbose: false,
  })
})

test('Skill Presentation has no Tool, SDK, schema, command, or runtime imports', () => {
  const source = readFileSync(
    new URL('./SkillToolResult.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain("from '../../tools/")
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain("from '../../commands.js'")
  expect(source).not.toContain("from '../../utils/")
  expect(source).not.toContain('@anthropic-ai/sdk')
  expect(source).not.toContain("from 'zod/v4'")
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
