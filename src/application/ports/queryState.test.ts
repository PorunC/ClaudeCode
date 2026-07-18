import { describe, expect, test } from 'bun:test'
import { createQueryState } from './queryState.js'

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
})
