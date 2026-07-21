import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  calculateCompletedAgentStats,
  calculateRunningAgentStats,
  countHiddenAgentToolUses,
  hasAgentProgressMessage,
  processAgentProgressMessages,
  type AgentProgressEnvelope,
  type AgentProgressWithMessage,
  type AgentSearchReadInfo,
  type AgentToolUseBlock,
} from './agentProgressModel.js'

function assistant(
  uuid: string,
  content: Array<Record<string, unknown>>,
  usage = {
    cache_creation_input_tokens: 1,
    cache_read_input_tokens: 2,
    input_tokens: 3,
    output_tokens: 4,
  },
): AgentProgressEnvelope {
  return {
    uuid,
    data: {
      message: {
        type: 'assistant',
        message: { content, usage },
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

test('Agent progress guard preserves message-field semantics', () => {
  expect(hasAgentProgressMessage(undefined)).toBeFalse()
  expect(hasAgentProgressMessage({})).toBeFalse()
  expect(hasAgentProgressMessage({ message: null })).toBeFalse()
  expect(hasAgentProgressMessage({ message: 'assistant' })).toBeFalse()
  expect(hasAgentProgressMessage({ message: {} })).toBeFalse()
  expect(hasAgentProgressMessage({ message: { type: 'assistant' } })).toBeTrue()
})

test('non-ant progress keeps assistant messages without classifying', () => {
  const first = assistant('assistant-1', [toolUse('read-1', 'Read')])
  const second = assistant('assistant-2', [{ type: 'text', text: 'working' }])
  let classifyCalls = 0
  const result = processAgentProgressMessages(
    [
      { uuid: 'invalid', data: { output: 'shell progress' } },
      first,
      user('user-1', [toolResult('read-1')]),
      second,
    ],
    {
      isAnt: false,
      isAgentRunning: true,
      classify() {
        classifyCalls++
        return null
      },
    },
  )
  expect(classifyCalls).toBe(0)
  expect(result).toEqual([
    { type: 'original', message: first },
    { type: 'original', message: second },
  ])
})

test('ant progress groups completed search, read, and REPL runs', () => {
  const bash = assistant('bash-use', [toolUse('bash-1', 'Bash')])
  const result = processAgentProgressMessages(
    [
      assistant('read-use', [toolUse('read-1', 'Read')]),
      user('read-result', [toolResult('read-1')]),
      assistant('search-use', [toolUse('search-1', 'Grep')]),
      user('search-result', [toolResult('search-1')]),
      bash,
      user('bash-result', [toolResult('bash-1')]),
      assistant('repl-use', [toolUse('repl-1', 'REPL')]),
      user('repl-result', [toolResult('repl-1')]),
    ],
    { isAnt: true, isAgentRunning: true, classify },
  )
  expect(result).toEqual([
    {
      type: 'summary',
      searchCount: 1,
      readCount: 1,
      replCount: 0,
      uuid: 'summary-read-use',
      isActive: false,
    },
    { type: 'original', message: bash },
    {
      type: 'summary',
      searchCount: 0,
      readCount: 0,
      replCount: 1,
      uuid: 'summary-repl-use',
      isActive: true,
    },
  ])
})

test('ant progress omits an unfinished collapsible use with no result count', () => {
  expect(
    processAgentProgressMessages(
      [assistant('read-use', [toolUse('read-1', 'Read')])],
      { isAnt: true, isAgentRunning: true, classify },
    ),
  ).toEqual([])
})

test('hidden progress counts each summary or tool-use message once', () => {
  const originalToolUse = assistant('bash-use', [
    toolUse('bash-1', 'Bash'),
    toolUse('bash-2', 'Bash'),
  ]) as AgentProgressWithMessage<AgentProgressEnvelope>
  const originalText = assistant('text', [
    { type: 'text', text: 'working' },
  ]) as AgentProgressWithMessage<AgentProgressEnvelope>
  expect(
    countHiddenAgentToolUses([
      {
        type: 'summary',
        searchCount: 2,
        readCount: 3,
        replCount: 0,
        uuid: 'summary-1',
        isActive: false,
      },
      { type: 'original', message: originalToolUse },
      { type: 'original', message: originalText },
    ]),
  ).toBe(2)
})

test('Agent progress statistics count messages and use the latest assistant usage', () => {
  const messages = [
    assistant('first', [toolUse('read-1', 'Read')]),
    user('first-result', [toolResult('read-1')]),
    { uuid: 'shell', data: { output: 'not an agent message' } },
    assistant(
      'second',
      [toolUse('grep-1', 'Grep'), toolUse('grep-2', 'Grep')],
      {
        cache_creation_input_tokens: 10,
        cache_read_input_tokens: 20,
        input_tokens: 30,
        output_tokens: 40,
      },
    ),
    user('second-result', [toolResult('grep-1'), toolResult('grep-2')]),
  ]
  expect(calculateRunningAgentStats(messages)).toEqual({
    toolUseCount: 2,
    tokens: 100,
  })
  expect(calculateCompletedAgentStats(messages)).toEqual({
    toolUseCount: 2,
    tokens: 100,
  })
  expect(calculateCompletedAgentStats([user('only-user', [])])).toEqual({
    toolUseCount: 0,
    tokens: null,
  })
})

test('Agent progress model has no React, Tool, SDK, runtime, or IO imports', () => {
  const source = readFileSync(
    new URL('./agentProgressModel.ts', import.meta.url),
    'utf8',
  )
  expect(source).not.toContain("from 'react'")
  expect(source).not.toContain("from '../../tools/")
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain("from '../../utils/")
  expect(source).not.toContain("from '../../bootstrap/")
  expect(source).not.toContain("from '../../infrastructure/")
  expect(source).not.toContain('@anthropic-ai/sdk')
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
