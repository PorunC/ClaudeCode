import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  selectLastAgentToolInfo,
  type AgentToolSummaryDependencies,
} from './agentToolSummaryModel.js'
import {
  type AgentProgressEnvelope,
  type AgentProgressWithMessage,
  type AgentSearchReadInfo,
  type AgentToolUseBlock,
} from './agentProgressModel.js'

function assistant(
  uuid: string,
  content: Array<Record<string, unknown>>,
): AgentProgressEnvelope {
  return {
    uuid,
    data: {
      message: {
        type: 'assistant',
        message: { content },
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

function toolUse(
  id: string,
  name: string,
  input: Record<string, unknown> = {},
): Record<string, unknown> {
  return { type: 'tool_use', id, name, input }
}

function toolResult(id: string): Record<string, unknown> {
  return { type: 'tool_result', tool_use_id: id, content: 'done' }
}

function classify(
  progress: AgentProgressWithMessage<AgentProgressEnvelope>,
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
  if (!tool) return null
  if (tool.name === 'Grep') {
    return { isSearch: true, isRead: false, isREPL: false }
  }
  if (tool.name === 'Read') {
    return { isSearch: false, isRead: true, isREPL: false }
  }
  if (tool.name === 'REPL') {
    return { isSearch: false, isRead: false, isREPL: true }
  }
  return null
}

function dependencies(
  described: string[] = [],
): AgentToolSummaryDependencies<AgentProgressEnvelope> {
  return {
    classify,
    formatSearchReadSummary: (searchCount, readCount) =>
      `${searchCount} searches, ${readCount} reads`,
    describeTool(toolUse) {
      described.push(toolUse.id)
      return `${toolUse.name}:${JSON.stringify(toolUse.input)}`
    },
  }
}

test('summarizes two trailing search and read results while skipping invalid progress', () => {
  const described: string[] = []
  const result = selectLastAgentToolInfo(
    [
      assistant('bash-use', [toolUse('bash-1', 'Bash')]),
      user('bash-result', [toolResult('bash-1')]),
      assistant('grep-use', [toolUse('grep-1', 'Grep')]),
      user('grep-result', [toolResult('grep-1')]),
      { uuid: 'shell-progress', data: { output: 'working' } },
      assistant('read-use', [toolUse('read-1', 'Read')]),
      user('read-result', [toolResult('read-1')]),
    ],
    dependencies(described),
  )

  expect(result).toBe('1 searches, 1 reads')
  expect(described).toEqual([])
})

test('a single trailing search result falls back to its tool description', () => {
  const described: string[] = []
  const result = selectLastAgentToolInfo(
    [
      assistant('grep-use', [
        toolUse('grep-1', 'Grep', { pattern: 'needle' }),
      ]),
      user('grep-result', [toolResult('grep-1')]),
    ],
    dependencies(described),
  )

  expect(result).toBe('Grep:{"pattern":"needle"}')
  expect(described).toEqual(['grep-1'])
})

test('REPL breaks the trailing search-read summary and describes the last result', () => {
  const result = selectLastAgentToolInfo(
    [
      assistant('grep-use', [toolUse('grep-1', 'Grep')]),
      user('grep-result', [toolResult('grep-1')]),
      assistant('read-use', [toolUse('read-1', 'Read')]),
      user('read-result', [toolResult('read-1')]),
      assistant('repl-use', [toolUse('repl-1', 'REPL')]),
      user('repl-result', [toolResult('repl-1')]),
    ],
    dependencies(),
  )

  expect(result).toBe('REPL:{}')
})

test('uses the first result block from the last matching user message', () => {
  const described: string[] = []
  const result = selectLastAgentToolInfo(
    [
      assistant('uses', [
        toolUse('first-use', 'First'),
        toolUse('second-use', 'Second'),
      ]),
      user('results', [toolResult('first-use'), toolResult('second-use')]),
    ],
    dependencies(described),
  )

  expect(result).toBe('First:{}')
  expect(described).toEqual(['first-use'])
})

test('returns null when the last result has no matching tool use', () => {
  const described: string[] = []
  const result = selectLastAgentToolInfo(
    [
      assistant('known-use', [toolUse('known', 'Read')]),
      user('unknown-result', [toolResult('unknown')]),
    ],
    dependencies(described),
  )

  expect(result).toBeNull()
  expect(described).toEqual([])
})

test('Agent tool summary model has only pure presentation dependencies', () => {
  const source = readFileSync(
    new URL('./agentToolSummaryModel.ts', import.meta.url),
    'utf8',
  )
  const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

  expect(imports.map(imported => imported.path)).toEqual([
    './agentProgressModel.js',
  ])
  expect(source).not.toContain('@anthropic-ai/sdk')
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
