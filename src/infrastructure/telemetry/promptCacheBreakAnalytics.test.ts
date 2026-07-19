import { describe, expect, test } from 'bun:test'
import type { PromptCacheBreakTelemetry } from '../../domain/telemetry/promptCacheBreak.js'
import { recordPromptCacheBreak } from './promptCacheBreakAnalytics.js'

describe('prompt-cache-break analytics adapter', () => {
  test('preserves the event name and metadata object', () => {
    const events: Array<{ eventName: string; metadata: unknown }> = []
    const metadata = {
      systemPromptChanged: false,
      toolSchemasChanged: false,
      modelChanged: false,
      fastModeChanged: false,
      cacheControlChanged: false,
      globalCacheStrategyChanged: false,
      betasChanged: false,
      autoModeChanged: false,
      overageChanged: false,
      cachedMCChanged: false,
      effortChanged: false,
      extraBodyChanged: false,
      addedToolCount: 0,
      removedToolCount: 0,
      systemCharDelta: 0,
      addedTools: '',
      removedTools: '',
      changedToolSchemas: '',
      addedBetas: '',
      removedBetas: '',
      prevGlobalCacheStrategy: '',
      newGlobalCacheStrategy: '',
      callNumber: 2,
      prevCacheReadTokens: 10_000,
      cacheReadTokens: 7_000,
      cacheCreationTokens: 3_000,
      timeSinceLastAssistantMsg: -1,
      lastAssistantMsgOver5minAgo: false,
      lastAssistantMsgOver1hAgo: false,
      requestId: 'request-1',
    } satisfies PromptCacheBreakTelemetry

    recordPromptCacheBreak(metadata, (eventName, eventMetadata) => {
      events.push({ eventName, metadata: eventMetadata })
    })

    expect(events).toEqual([
      { eventName: 'tengu_prompt_cache_break', metadata },
    ])
  })
})
