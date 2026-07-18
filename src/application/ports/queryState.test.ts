import { describe, expect, test } from 'bun:test'
import { advanceQueryState, createQueryState } from './queryState.js'

describe('query state', () => {
  test('creates the documented initial loop state', () => {
    const messages = ['initial']
    const toolUseContext = { agentId: undefined }
    const state = createQueryState({
      messages,
      toolUseContext,
      maxOutputTokensOverride: 1024,
    })

    expect(state.messages).toBe(messages)
    expect(state.toolUseContext).toBe(toolUseContext)
    expect(state.autoCompactTracking).toBeUndefined()
    expect(state.maxOutputTokensRecoveryCount).toBe(0)
    expect(state.hasAttemptedReactiveCompact).toBe(false)
    expect(state.maxOutputTokensOverride).toBe(1024)
    expect(state.pendingToolUseSummary).toBeUndefined()
    expect(state.stopHookActive).toBeUndefined()
    expect(state.turnCount).toBe(1)
    expect(state.transition).toBeUndefined()
  })

  test('applies reset defaults while preserving explicit recovery fields', () => {
    const summary = Promise.resolve({ summary: 'ready' })
    const state = advanceQueryState<
      string,
      { agentId?: string },
      { compacted: boolean },
      { summary: string }
    >({
      messages: ['next'],
      toolUseContext: { agentId: 'agent-1' },
      autoCompactTracking: { compacted: true },
      turnCount: 3,
      transition: { reason: 'next_turn' },
      maxOutputTokensRecoveryCount: 2,
      hasAttemptedReactiveCompact: true,
      maxOutputTokensOverride: 64000,
      pendingToolUseSummary: summary,
      stopHookActive: true,
    })

    expect(state.maxOutputTokensRecoveryCount).toBe(2)
    expect(state.hasAttemptedReactiveCompact).toBe(true)
    expect(state.maxOutputTokensOverride).toBe(64000)
    expect(state.pendingToolUseSummary).toBe(summary)
    expect(state.stopHookActive).toBe(true)
    expect(state.transition).toEqual({ reason: 'next_turn' })

    const resetState = advanceQueryState<
      string,
      { agentId?: string },
      { compacted: boolean },
      { summary: string }
    >({
      messages: ['fresh'],
      toolUseContext: { agentId: undefined },
      autoCompactTracking: undefined,
      turnCount: 1,
      transition: { reason: 'token_budget_continuation' },
    })

    expect(resetState.maxOutputTokensRecoveryCount).toBe(0)
    expect(resetState.hasAttemptedReactiveCompact).toBe(false)
    expect(resetState.maxOutputTokensOverride).toBeUndefined()
    expect(resetState.pendingToolUseSummary).toBeUndefined()
    expect(resetState.stopHookActive).toBeUndefined()
  })
})
