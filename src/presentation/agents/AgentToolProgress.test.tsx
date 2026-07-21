import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import type React from 'react'
import { Text } from '../../ink.js'
import { AgentPromptDisplay } from './AgentTranscript.js'
import {
  renderAgentToolProgressMessage,
  type AgentToolProgressPresentationDependencies,
} from './AgentToolProgress.js'
import type {
  AgentProgressEnvelope,
  AgentProgressWithMessage,
  AgentSearchReadInfo,
  AgentToolUseBlock,
} from './agentProgressModel.js'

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

function assistant(
  uuid: string,
  content: Array<Record<string, unknown>>,
  options: {
    prompt?: string
    usage?: {
      cache_creation_input_tokens?: number
      cache_read_input_tokens?: number
      input_tokens: number
      output_tokens: number
    }
  } = {},
): AgentProgressEnvelope {
  return {
    uuid,
    data: {
      prompt: options.prompt,
      message: {
        type: 'assistant',
        message: { content, usage: options.usage },
      },
    },
  }
}

function user(
  uuid: string,
  content: Array<Record<string, unknown>>,
): AgentProgressEnvelope {
  return {
    uuid,
    data: {
      message: {
        type: 'user',
        message: { content },
      },
    },
  }
}

function toolUse(id: string, name: string): Record<string, unknown> {
  return { type: 'tool_use', id, name, input: {} }
}

function toolResult(id: string): Record<string, unknown> {
  return { type: 'tool_result', tool_use_id: id, content: 'done' }
}

type TestTools = { kind: 'tools' }
type TestLookups = { kind: 'lookups' }

const tools: TestTools = { kind: 'tools' }

function classify(
  progress: AgentProgressWithMessage<AgentProgressEnvelope>,
  _tools: TestTools,
  toolUseByID: ReadonlyMap<string, AgentToolUseBlock>,
): AgentSearchReadInfo | null {
  const message = progress.data.message
  const first = message.message.content[0]
  const tool =
    message.type === 'assistant'
      ? first
      : first?.type === 'tool_result'
        ? toolUseByID.get(first.tool_use_id as string)
        : undefined
  if (tool?.name === 'Grep') {
    return { isSearch: true, isRead: false, isREPL: false }
  }
  if (tool?.name === 'Read') {
    return { isSearch: false, isRead: true, isREPL: false }
  }
  if (tool?.name === 'REPL') {
    return { isSearch: false, isRead: false, isREPL: true }
  }
  return null
}

function dependencies(
  overrides: Partial<
    AgentToolProgressPresentationDependencies<
      AgentProgressEnvelope,
      TestTools,
      TestLookups
    >
  > = {},
): AgentToolProgressPresentationDependencies<
  AgentProgressEnvelope,
  TestTools,
  TestLookups
> {
  return {
    isAnt: true,
    classify,
    formatNumber: value => `#${value}`,
    formatSearchReadSummary: (search, read, active, repl) =>
      `summary:${search}:${read}:${active}:${repl}`,
    buildSubagentLookups: () => ({
      lookups: { kind: 'lookups' },
      inProgressToolUseIDs: new Set(['pending-tool']),
    }),
    ...overrides,
  }
}

const options = { tools, verbose: true }

test('renders the established initializing state for empty progress', () => {
  const result = renderAgentToolProgressMessage(
    [],
    options,
    () => null,
    dependencies(),
  )

  expect(collectText(result)).toBe('Initializing…')
})

test('renders condensed singular, plural, and truthy token text', () => {
  const usage = {
    cache_creation_input_tokens: 1,
    cache_read_input_tokens: 2,
    input_tokens: 3,
    output_tokens: 4,
  }
  const one = renderAgentToolProgressMessage(
    [assistant('one', [toolUse('tool-1', 'Bash')], { usage })],
    { ...options, terminalSize: { columns: 80, rows: 15 } },
    () => null,
    dependencies(),
  )
  expect(collectText(one)).toContain(
    'In progress… · 1 tool use · #10 tokens · ',
  )

  const two = renderAgentToolProgressMessage(
    [
      assistant('one', [toolUse('tool-1', 'Bash')]),
      assistant('two', [toolUse('tool-2', 'Bash')]),
    ],
    { ...options, terminalSize: { columns: 80, rows: 15 } },
    () => null,
    dependencies(),
  )
  expect(collectText(two)).toContain('In progress… · 2 tool uses')
  expect(collectText(two)).not.toContain('tokens')
})

test('uses ordinary progress at the exact terminal threshold', () => {
  const progress = [
    assistant('message-1', [{ type: 'text', text: 'normal progress' }]),
  ]
  const renderMessage = () => <Text>ordinary progress</Text>
  const boundary = renderAgentToolProgressMessage(
    progress,
    { ...options, terminalSize: { columns: 80, rows: 16 } },
    renderMessage,
    dependencies(),
  )
  const below = renderAgentToolProgressMessage(
    progress,
    { ...options, terminalSize: { columns: 80, rows: 15 } },
    renderMessage,
    dependencies(),
  )

  expect(collectText(boundary)).toContain('ordinary progress')
  expect(collectText(boundary)).not.toContain('In progress…')
  expect(collectText(below)).toContain('In progress… · 0 tool uses')
})

test('renders grouped search and read progress through injected formatting', () => {
  const result = renderAgentToolProgressMessage(
    [
      assistant('grep-use', [toolUse('grep-1', 'Grep')]),
      user('grep-result', [toolResult('grep-1')]),
      assistant('read-use', [toolUse('read-1', 'Read')]),
      user('read-result', [toolResult('read-1')]),
    ],
    options,
    () => null,
    dependencies(),
  )

  expect(collectText(result)).toContain('summary:1:1:true:0')
})

test('shows only the last three messages and counts hidden tool uses', () => {
  const renderedKeys: Array<string | undefined> = []
  const progress = Array.from({ length: 5 }, (_, index) =>
    assistant(`message-${index + 1}`, [
      toolUse(`tool-${index + 1}`, 'Bash'),
    ]),
  )
  const result = renderAgentToolProgressMessage(
    progress,
    options,
    request => {
      renderedKeys.push(request.key as string | undefined)
      return <Text>{request.key}</Text>
    },
    dependencies(),
  )

  expect(renderedKeys).toEqual(['message-3', 'message-4', 'message-5'])
  expect(collectText(result)).toContain('+2 more tool uses ')
})

test('transcript mode renders the prompt and the full message list', () => {
  const renderedKeys: Array<string | undefined> = []
  const progress = Array.from({ length: 5 }, (_, index) =>
    assistant(
      `message-${index + 1}`,
      [{ type: 'text', text: `message ${index + 1}` }],
      index === 0 ? { prompt: 'Inspect the workspace' } : {},
    ),
  )
  const result = renderAgentToolProgressMessage(
    progress,
    {
      ...options,
      terminalSize: { columns: 80, rows: 1 },
      isTranscriptMode: true,
    },
    request => {
      renderedKeys.push(request.key as string | undefined)
      return <Text>{request.key}</Text>
    },
    dependencies(),
  )

  expect(renderedKeys).toEqual([
    'message-1',
    'message-2',
    'message-3',
    'message-4',
    'message-5',
  ])
  expect(findElementsByType(result, AgentPromptDisplay)[0]?.props.prompt).toBe(
    'Inspect the workspace',
  )
  expect(collectText(result)).not.toContain('more tool')
  expect(collectText(result)).not.toContain('In progress…')
})

test('falls back for an empty grouped result unless transcript prompt exists', () => {
  const pendingSearch = [
    assistant('grep-use', [toolUse('grep-1', 'Grep')]),
  ]
  const ordinary = renderAgentToolProgressMessage(
    pendingSearch,
    options,
    () => null,
    dependencies(),
  )
  expect(collectText(ordinary)).toBe('Initializing…')

  const transcript = renderAgentToolProgressMessage(
    [
      assistant('grep-use', [toolUse('grep-1', 'Grep')], {
        prompt: 'Search the project',
      }),
    ],
    { ...options, isTranscriptMode: true },
    () => null,
    dependencies(),
  )
  expect(collectText(transcript)).not.toContain('Initializing…')
  expect(findElementsByType(transcript, AgentPromptDisplay)[0]?.props.prompt)
    .toBe('Search the project')
})

test('Agent progress Presentation has no concrete runtime dependencies', () => {
  const source = readFileSync(
    new URL('./AgentToolProgress.tsx', import.meta.url),
    'utf8',
  )
  const imports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(source)
  const paths = imports.map(imported => imported.path)

  expect(paths.some(path => path.includes('/Tool'))).toBeFalse()
  expect(paths.some(path => path.startsWith('@anthropic-ai/'))).toBeFalse()
  expect(paths.some(path => path.includes('/bootstrap/'))).toBeFalse()
  expect(paths.some(path => path.includes('/infrastructure/'))).toBeFalse()
  expect(paths.some(path => path.includes('/utils/'))).toBeFalse()
  expect(paths.some(path => path.startsWith('bun:'))).toBeFalse()
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
