import { expect, test } from 'bun:test'
import type { QueryDeps } from '../application/ports/queryDeps.js'
import type { ToolUseContext } from '../Tool.js'
import { asSystemPrompt } from '../utils/systemPromptType.js'
import {
  createAgentHookQuery,
  type AgentHookQueryRuntime,
} from './agentHookQuery.js'

const baseParams = {
  messages: [],
  systemPrompt: asSystemPrompt([]),
  userContext: {},
  systemContext: {},
  canUseTool: () => undefined,
  querySource: 'hook_agent',
}

test('binds Hook queries to dependencies installed on the context', () => {
  const deps = {} as QueryDeps
  const toolUseContext = {
    options: { queryDeps: deps },
  } as ToolUseContext
  let received: Parameters<AgentHookQueryRuntime>[0] | undefined
  const stream = {
    async *[Symbol.asyncIterator]() {},
  }
  const query = createAgentHookQuery(params => {
    received = params
    return stream
  })

  expect(query({ ...baseParams, toolUseContext })).toBe(stream)
  expect(received?.deps).toBe(deps)
  expect(received?.toolUseContext).toBe(toolUseContext)
  expect(received?.querySource).toBe('hook_agent')
})

test('rejects a Hook context that bypassed query composition', () => {
  const toolUseContext = { options: {} } as ToolUseContext
  const query = createAgentHookQuery(() => {
    throw new Error('runtime should not be called')
  })

  expect(() => query({ ...baseParams, toolUseContext })).toThrow(
    'Query dependencies are missing from the runtime context',
  )
})
