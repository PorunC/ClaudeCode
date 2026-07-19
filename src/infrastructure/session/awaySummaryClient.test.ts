import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  buildAwaySummaryPrompt,
  requestAwaySummary,
  type AwaySummaryClientDependencies,
} from './awaySummaryClient.js'

describe('away summary infrastructure client', () => {
  test('builds the established prompt with optional session memory', () => {
    const instruction =
      'The user stepped away and is coming back. Write exactly 1-3 short sentences. Start by stating the high-level task — what they are building or debugging, not implementation details. Next: the concrete next step. Skip status reports and commit recaps.'

    expect(buildAwaySummaryPrompt(null)).toBe(instruction)
    expect(buildAwaySummaryPrompt('memory')).toBe(
      `Session memory (broader context):\nmemory\n\n${instruction}`,
    )
  })

  test('sends the established low-output model request and maps the response', async () => {
    const signal = new AbortController().signal
    const existingMessage = { type: 'user', uuid: 'existing' } as Message
    const promptMessage = { type: 'user', uuid: 'prompt' } as Message
    let request: Parameters<AwaySummaryClientDependencies['query']>[0] | undefined

    const dependencies: AwaySummaryClientDependencies = {
      createPromptMessage: content => {
        expect(content).toBe(buildAwaySummaryPrompt('session memory'))
        return promptMessage
      },
      query: (async value => {
        request = value
        return {
          isApiErrorMessage: false,
          message: { content: [{ type: 'text', text: 'summary text' }] },
        } as never
      }) as AwaySummaryClientDependencies['query'],
      extractAssistantText: () => 'summary text',
      getModel: () => 'small-fast-model',
      getToolPermissionContext: async () => ({}) as never,
    }

    const result = await requestAwaySummary(
      [existingMessage],
      'session memory',
      signal,
      dependencies,
    )

    expect(result).toEqual({
      isApiErrorMessage: false,
      text: 'summary text',
    })
    expect(request).toMatchObject({
      messages: [existingMessage, promptMessage],
      systemPrompt: [],
      thinkingConfig: { type: 'disabled' },
      tools: [],
      signal,
      options: {
        model: 'small-fast-model',
        toolChoice: undefined,
        isNonInteractiveSession: false,
        hasAppendSystemPrompt: false,
        agents: [],
        querySource: 'away_summary',
        mcpTools: [],
        skipCacheWrite: true,
      },
    })
    expect(await request?.options.getToolPermissionContext()).toEqual({})
  })
})
