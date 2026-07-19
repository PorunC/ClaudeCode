import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { CLI_SYSPROMPT_PREFIXES } from '../constants/system.js'
import { SYSTEM_PROMPT_DYNAMIC_BOUNDARY } from '../domain/conversation/systemPromptBoundary.js'
import { asSystemPrompt } from '../utils/systemPromptType.js'
import {
  createApiSystemPromptProjection,
  logAPIPrefix,
  splitSysPromptPrefix,
} from './apiSystemPrompt.js'

describe('API system prompt composition', () => {
  test('maps domain events to the established telemetry in call order', () => {
    const events: Array<[string, unknown]> = []
    const projection = createApiSystemPromptProjection({
      shouldUseGlobalCacheScope: () => true,
      hash: value => `hash:${value}`,
      logEvent: (name, metadata) => events.push([name, metadata]),
    })
    const cliPrefix = [...CLI_SYSPROMPT_PREFIXES][0]!
    const prompt = asSystemPrompt([
      'x-anthropic-billing-header: test',
      cliPrefix,
      'static',
      SYSTEM_PROMPT_DYNAMIC_BOUNDARY,
      'dynamic',
    ])

    expect(
      projection.splitSysPromptPrefix(prompt, {
        skipGlobalCacheForSystemPrompt: true,
      }),
    ).toHaveLength(3)
    projection.logAPIPrefix(prompt)

    expect(events).toEqual([
      ['tengu_sysprompt_using_tool_based_cache', { promptBlockCount: 5 }],
      [
        'tengu_sysprompt_boundary_found',
        { blockCount: 4, staticBlockLength: 6, dynamicBlockLength: 7 },
      ],
      [
        'tengu_sysprompt_block',
        {
          snippet: 'x-anthropic-billing-',
          length: 32,
          hash: 'hash:x-anthropic-billing-header: test',
        },
      ],
    ])
  })

  test('preserves the facade identities and keeps claude off utils/api', async () => {
    const legacy = await import('../utils/api.js')
    const claudeSource = readFileSync(
      new URL('../services/api/claude.ts', import.meta.url),
      'utf8',
    )

    expect(legacy.logAPIPrefix).toBe(logAPIPrefix)
    expect(legacy.splitSysPromptPrefix).toBe(splitSysPromptPrefix)
    expect(claudeSource).toContain("from '../../bootstrap/apiSystemPrompt.js'")
    expect(claudeSource).not.toContain("from '../../utils/api.js'")
  })
})
