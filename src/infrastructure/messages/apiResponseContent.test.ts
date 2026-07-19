import { describe, expect, test } from 'bun:test'
import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages.mjs'
import type { AgentId } from '../../domain/conversation/ids.js'
import {
  normalizeContentFromAPI,
  type ApiResponseContentRuntime,
} from './apiResponseContent.js'

type TestTool = { name: string }
type TestTools = readonly TestTool[]

type Calls = {
  parsed: string[]
  found: string[]
  normalized: Array<{
    tool: TestTool
    input: Record<string, unknown>
    agentId?: AgentId
  }>
  parseFailures: Array<{ toolName: string; input: string }>
  normalizationErrors: unknown[]
  whitespaceLengths: number[]
}

function content(value: unknown): BetaMessage['content'] {
  return value as BetaMessage['content']
}

function createRuntime(
  calls: Calls,
  overrides: Partial<ApiResponseContentRuntime<TestTool, TestTools>> = {},
): ApiResponseContentRuntime<TestTool, TestTools> {
  return {
    parseJSON(input) {
      calls.parsed.push(input)
      try {
        return JSON.parse(input)
      } catch {
        return null
      }
    },
    findToolByName(tools, name) {
      calls.found.push(name)
      return tools.find(tool => tool.name === name)
    },
    normalizeToolInput(tool, input, agentId) {
      calls.normalized.push({ tool, input, agentId })
      return { ...input, normalized: true }
    },
    reportToolInputParseFailure(toolName, input) {
      calls.parseFailures.push({ toolName, input })
    },
    reportToolInputNormalizationError(error) {
      calls.normalizationErrors.push(error)
    },
    reportWhitespaceResponse(length) {
      calls.whitespaceLengths.push(length)
    },
    ...overrides,
  }
}

function createCalls(): Calls {
  return {
    parsed: [],
    found: [],
    normalized: [],
    parseFailures: [],
    normalizationErrors: [],
    whitespaceLengths: [],
  }
}

describe('API response content infrastructure', () => {
  test('returns an empty array for missing content', () => {
    const calls = createCalls()

    expect(
      normalizeContentFromAPI(createRuntime(calls), null as never, []),
    ).toEqual([])
    expect(calls).toEqual(createCalls())
  })

  test('parses and applies tool-specific input normalization', () => {
    const calls = createCalls()
    const tool = { name: 'Read' }
    const agentId = 'a1234567890abcdef' as AgentId
    const result = normalizeContentFromAPI(
      createRuntime(calls),
      content([
        {
          type: 'tool_use',
          id: 'tool-1',
          name: 'Read',
          input: '{"file_path":"/tmp/a"}',
        },
      ]),
      [tool],
      agentId,
    )

    expect(result).toEqual([
      {
        type: 'tool_use',
        id: 'tool-1',
        name: 'Read',
        input: { file_path: '/tmp/a', normalized: true },
      },
    ])
    expect(calls.parsed).toEqual(['{"file_path":"/tmp/a"}'])
    expect(calls.found).toEqual(['Read'])
    expect(calls.normalized).toEqual([
      { tool, input: { file_path: '/tmp/a' }, agentId },
    ])
    expect(calls.parseFailures).toEqual([])
  })

  test('reports malformed streamed input and falls back to an object', () => {
    const calls = createCalls()
    const result = normalizeContentFromAPI(
      createRuntime(calls),
      content([
        {
          type: 'tool_use',
          id: 'tool-1',
          name: 'Missing',
          input: '{bad json',
        },
        {
          type: 'tool_use',
          id: 'tool-2',
          name: 'Missing',
          input: '',
        },
      ]),
      [],
    )

    expect(result).toEqual([
      {
        type: 'tool_use',
        id: 'tool-1',
        name: 'Missing',
        input: {},
      },
      {
        type: 'tool_use',
        id: 'tool-2',
        name: 'Missing',
        input: {},
      },
    ])
    expect(calls.parseFailures).toEqual([
      { toolName: 'Missing', input: '{bad json' },
    ])
    expect(calls.found).toEqual(['Missing', 'Missing'])
  })

  test('keeps original input when tool-specific normalization throws', () => {
    const calls = createCalls()
    const input = { command: 'echo ok' }
    const error = new Error('normalization failed')
    const runtime = createRuntime(calls, {
      normalizeToolInput() {
        throw error
      },
    })
    const result = normalizeContentFromAPI(
      runtime,
      content([
        { type: 'tool_use', id: 'tool-1', name: 'Bash', input },
      ]),
      [{ name: 'Bash' }],
    )

    expect(result[0]).toEqual({
      type: 'tool_use',
      id: 'tool-1',
      name: 'Bash',
      input,
    })
    expect((result[0] as { input: unknown }).input).toBe(input)
    expect(calls.normalizationErrors).toEqual([error])
  })

  test('rejects primitive tool input and skips lookup for parsed primitives', () => {
    const calls = createCalls()
    const runtime = createRuntime(calls)

    expect(() =>
      normalizeContentFromAPI(
        runtime,
        content([{ type: 'tool_use', id: 'one', name: 'Read', input: 1 }]),
        [],
      ),
    ).toThrow('Tool use input must be a string or object')

    expect(
      normalizeContentFromAPI(
        runtime,
        content([
          { type: 'tool_use', id: 'two', name: 'Read', input: '123' },
        ]),
        [],
      ),
    ).toEqual([
      { type: 'tool_use', id: 'two', name: 'Read', input: 123 },
    ])
    expect(calls.found).toEqual([])
  })

  test('reports whitespace while preserving text and pass-through identities', () => {
    const calls = createCalls()
    const whitespace = { type: 'text' as const, text: ' \n' }
    const thinking = { type: 'thinking' as const, thinking: 'work' }
    const result = normalizeContentFromAPI(
      createRuntime(calls),
      content([whitespace, thinking]),
      [],
    )

    expect(result[0]).toBe(whitespace)
    expect(result[1]).toBe(thinking)
    expect(calls.whitespaceLengths).toEqual([2])
  })

  test('parses string server-tool input and preserves object input', () => {
    const calls = createCalls()
    const objectBlock = {
      type: 'server_tool_use' as const,
      id: 'server-2',
      name: 'web_search' as const,
      input: { query: 'kept' },
    }
    const result = normalizeContentFromAPI(
      createRuntime(calls),
      content([
        {
          type: 'server_tool_use',
          id: 'server-1',
          name: 'web_search',
          input: '{"query":"parsed"}',
        },
        {
          type: 'server_tool_use',
          id: 'server-bad',
          name: 'web_search',
          input: '{bad json',
        },
        objectBlock,
      ]),
      [],
    )

    expect(result[0]).toEqual({
      type: 'server_tool_use',
      id: 'server-1',
      name: 'web_search',
      input: { query: 'parsed' },
    })
    expect(result[1]).toEqual({
      type: 'server_tool_use',
      id: 'server-bad',
      name: 'web_search',
      input: {},
    })
    expect(result[2]).toBe(objectBlock)
    expect(calls.parseFailures).toEqual([])
  })
})
