import { expect, test } from 'bun:test'
import type { CacheSafeParams } from '../utils/forkedAgent.js'
import type { Message } from '../types/message.js'
import type { ToolUseContext } from '../Tool.js'
import { asSystemPrompt } from '../utils/systemPromptType.js'
import { createBtwSideQuestionRuntime } from './btwSideQuestion.js'

function createContext(messages: Message[]): ToolUseContext {
  return {
    messages,
    options: {
      tools: ['Read'],
      mainLoopModel: 'model',
      mcpClients: ['mcp'],
    },
  } as unknown as ToolUseContext
}

test('reuses the saved query prefix with current projected messages', async () => {
  const complete = { type: 'user', uuid: 'user-1' } as Message
  const inProgress = {
    type: 'assistant',
    message: { stop_reason: null },
    uuid: 'assistant-1',
  } as Message
  const context = createContext([complete, inProgress])
  const saved = {
    systemPrompt: asSystemPrompt(['saved prompt']),
    userContext: { user: 'saved' },
    systemContext: { system: 'saved' },
  } as CacheSafeParams
  let projectedInput: Message[] | undefined
  let received:
    | Parameters<
        Parameters<typeof createBtwSideQuestionRuntime>[0]['runSideQuestion']
      >[0]
    | undefined
  let fallbackLoads = 0
  let useCount = 0
  const runtime = createBtwSideQuestionRuntime({
    getLastCacheSafeParams: () => saved,
    getMessagesAfterCompactBoundary(messages) {
      projectedInput = messages
      return messages
    },
    getSystemPrompt: async () => {
      fallbackLoads += 1
      return []
    },
    getUserContext: async () => {
      fallbackLoads += 1
      return {}
    },
    getSystemContext: async () => {
      fallbackLoads += 1
      return {}
    },
    async runSideQuestion(input) {
      received = input
      return { response: 'saved answer', usage: {} as never }
    },
    recordUse() {
      useCount += 1
    },
  })

  expect(Object.isFrozen(runtime)).toBe(true)
  runtime.recordUse()
  expect(await runtime.ask({ question: 'question', context })).toEqual({
    response: 'saved answer',
    usage: {},
  })
  expect(useCount).toBe(1)
  expect(fallbackLoads).toBe(0)
  expect(projectedInput).toEqual([complete])
  expect(received).toEqual({
    question: 'question',
    cacheSafeParams: {
      systemPrompt: saved.systemPrompt,
      userContext: saved.userContext,
      systemContext: saved.systemContext,
      toolUseContext: context,
      forkContextMessages: [complete],
    },
  })
})

test('rebuilds the query prefix when no saved snapshot exists', async () => {
  const messages = [{ type: 'user', uuid: 'user-1' }] as Message[]
  const context = createContext(messages)
  let promptArgs: unknown[] | undefined
  let received: CacheSafeParams | undefined
  const runtime = createBtwSideQuestionRuntime({
    getLastCacheSafeParams: () => null,
    getMessagesAfterCompactBoundary: value => value,
    async getSystemPrompt(...args) {
      promptArgs = args
      return ['rebuilt prompt']
    },
    getUserContext: async () => ({ user: 'rebuilt' }),
    getSystemContext: async () => ({ system: 'rebuilt' }),
    async runSideQuestion(input) {
      received = input.cacheSafeParams
      return { response: 'rebuilt answer', usage: {} as never }
    },
    recordUse() {},
  })

  expect(await runtime.ask({ question: 'question', context })).toEqual({
    response: 'rebuilt answer',
    usage: {},
  })
  expect(promptArgs).toEqual([
    context.options.tools,
    context.options.mainLoopModel,
    [],
    context.options.mcpClients,
  ])
  expect(received).toEqual({
    systemPrompt: asSystemPrompt(['rebuilt prompt']),
    userContext: { user: 'rebuilt' },
    systemContext: { system: 'rebuilt' },
    toolUseContext: context,
    forkContextMessages: messages,
  })
})
