import { describe, expect, test } from 'bun:test'
import { createGetContextUsageUseCase } from './getContextUsage.js'

describe('get context usage Application flow', () => {
  test('assembles the current runtime view before collecting usage', async () => {
    const trace: string[] = []
    const messages = [{ id: 'message' }]
    const firstState = { id: 'initial-state' }
    const secondState = { id: 'collector-state' }
    const states = [firstState, secondState]
    const expected = { totalTokens: 42 }
    let collectionInput: unknown
    const getContextUsage = createGetContextUsageUseCase({
      getAppState: () => {
        const state = states.shift()!
        trace.push(`state:${state.id}`)
        return state
      },
      getMainLoopModel: () => {
        trace.push('model')
        return 'test-model'
      },
      buildTools: state => {
        trace.push(`tools:${state.id}`)
        return [{ name: 'tool' }]
      },
      getAgentDefinitions: state => {
        trace.push(`agents:${state.id}`)
        return { allAgents: [{ name: 'agent' }] }
      },
      collectContextData: async input => {
        trace.push('collect')
        collectionInput = input
        expect(input.getAppState()).toBe(secondState)
        return expected
      },
    })

    const result = await getContextUsage({
      messages,
      customSystemPrompt: 'custom',
      appendSystemPrompt: 'append',
    })

    expect(result).toBe(expected)
    expect(trace).toEqual([
      'state:initial-state',
      'model',
      'tools:initial-state',
      'agents:initial-state',
      'collect',
      'state:collector-state',
    ])
    expect(collectionInput).toMatchObject({
      messages,
      options: {
        mainLoopModel: 'test-model',
        tools: [{ name: 'tool' }],
        agentDefinitions: { allAgents: [{ name: 'agent' }] },
        customSystemPrompt: 'custom',
        appendSystemPrompt: 'append',
      },
    })
  })

  test('propagates collection failures for the presentation boundary', async () => {
    const error = new Error('collection failed')
    const getContextUsage = createGetContextUsageUseCase({
      getAppState: () => ({}),
      getMainLoopModel: () => 'model',
      buildTools: () => [],
      getAgentDefinitions: () => ({}),
      collectContextData: async () => {
        throw error
      },
    })

    await expect(getContextUsage({ messages: [] })).rejects.toBe(error)
  })

  test('depends only on injected ports and leaves the CLI handler thin', async () => {
    const [source, printSource] = await Promise.all([
      Bun.file(new URL('./getContextUsage.ts', import.meta.url)).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
    ])
    const handler = printSource.slice(
      printSource.indexOf("message.request.subtype === 'get_context_usage'"),
      printSource.indexOf("message.request.subtype === 'mcp_message'"),
    )

    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('commands/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(handler).toContain('await getContextUsage({')
    expect(handler).not.toContain('collectContextData(')
    expect(handler).not.toContain('buildAllTools(')
    expect(handler).not.toContain('getMainLoopModel(')
    expect(handler).not.toContain('getAppState(')
  })
})
