import { describe, expect, test } from 'bun:test'
import { createLoadModelDisplayUseCase } from './loadModelDisplay.js'

describe('model display application loading', () => {
  test('uses only the base reader for an explicit model', () => {
    const events: string[] = []
    const loadModelDisplay = createLoadModelDisplayUseCase({
      getModelDisplayString: model => {
        events.push(`model:${model}`)
        return 'sonnet (claude-sonnet)'
      },
      isClaudeAISubscriber: () => {
        events.push('subscriber')
        return true
      },
      getClaudeAiUserDefaultModelDescription: () => {
        events.push('description')
        return 'Sonnet default'
      },
    })

    expect(loadModelDisplay('sonnet')).toEqual({
      baseLabel: 'sonnet (claude-sonnet)',
      claudeAiDefaultDescription: null,
    })
    expect(events).toEqual(['model:sonnet'])
  })

  test('reads subscriber state after the base label for a default model', () => {
    const events: string[] = []
    const loadModelDisplay = createLoadModelDisplayUseCase({
      getModelDisplayString: () => {
        events.push('model')
        return 'Default (claude-sonnet)'
      },
      isClaudeAISubscriber: () => {
        events.push('subscriber')
        return false
      },
      getClaudeAiUserDefaultModelDescription: () => {
        events.push('description')
        return 'unused'
      },
    })

    expect(loadModelDisplay(null)).toEqual({
      baseLabel: 'Default (claude-sonnet)',
      claudeAiDefaultDescription: null,
    })
    expect(events).toEqual(['model', 'subscriber'])
  })

  test('reads the subscriber description last when enabled', () => {
    const events: string[] = []
    const loadModelDisplay = createLoadModelDisplayUseCase({
      getModelDisplayString: () => {
        events.push('model')
        return 'Default (legacy description)'
      },
      isClaudeAISubscriber: () => {
        events.push('subscriber')
        return true
      },
      getClaudeAiUserDefaultModelDescription: () => {
        events.push('description')
        return 'Sonnet 4.6 · Best for everyday tasks'
      },
    })

    expect(loadModelDisplay(null)).toEqual({
      baseLabel: 'Default (legacy description)',
      claudeAiDefaultDescription:
        'Sonnet 4.6 · Best for everyday tasks',
    })
    expect(events).toEqual(['model', 'subscriber', 'description'])
  })

  test('preserves reader failures and stops later reads', () => {
    const failure = new Error('subscriber lookup failed')
    let descriptionCalls = 0
    const loadModelDisplay = createLoadModelDisplayUseCase({
      getModelDisplayString: () => 'Default',
      isClaudeAISubscriber: () => {
        throw failure
      },
      getClaudeAiUserDefaultModelDescription: () => {
        descriptionCalls += 1
        return 'unused'
      },
    })

    expect(() => loadModelDisplay(null)).toThrow(failure)
    expect(descriptionCalls).toBe(0)
  })
})
