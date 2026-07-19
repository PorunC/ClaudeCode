import { afterEach, describe, expect, test } from 'bun:test'
import { join } from 'path'
import {
  addApiRequestToCache,
  clearAllDumpState,
  clearApiRequestCache,
  clearDumpState,
  createDumpPromptsFetch,
  getDumpPromptsPath,
  getLastApiRequests,
} from './dumpPrompts.js'

const originalConfigDirectory = process.env.CLAUDE_CONFIG_DIR

afterEach(() => {
  if (originalConfigDirectory === undefined) {
    delete process.env.CLAUDE_CONFIG_DIR
  } else {
    process.env.CLAUDE_CONFIG_DIR = originalConfigDirectory
  }
})

describe('prompt-dump composition', () => {
  test('preserves the historical API service facade identities', async () => {
    const legacy = await import('../services/api/dumpPrompts.js')

    expect(legacy.addApiRequestToCache).toBe(addApiRequestToCache)
    expect(legacy.clearAllDumpState).toBe(clearAllDumpState)
    expect(legacy.clearApiRequestCache).toBe(clearApiRequestCache)
    expect(legacy.clearDumpState).toBe(clearDumpState)
    expect(legacy.createDumpPromptsFetch).toBe(createDumpPromptsFetch)
    expect(legacy.getDumpPromptsPath).toBe(getDumpPromptsPath)
    expect(legacy.getLastApiRequests).toBe(getLastApiRequests)
  })

  test('preserves the explicit agent dump path', () => {
    process.env.CLAUDE_CONFIG_DIR = '/tmp/claude-config'

    expect(getDumpPromptsPath('agent-1')).toBe(
      join('/tmp/claude-config', 'dump-prompts', 'agent-1.jsonl'),
    )
  })
})
