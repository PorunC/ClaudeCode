import { describe, expect, test } from 'bun:test'
import {
  getClaudeAiMcpConfigDeduplicationDecision,
  getPluginMcpConfigDeduplicationDecision,
  indexMcpConfigSignatures,
  recordMcpConfigSignature,
} from './configDeduplication.js'

describe('MCP config deduplication policy', () => {
  test('indexes the first server name for each non-null signature', () => {
    const signatures = indexMcpConfigSignatures(
      {
        first: { signature: 'same' },
        second: { signature: 'same' },
        ignored: { signature: null },
      },
      config => config.signature,
    )
    recordMcpConfigSignature(signatures, 'later', 'new')

    expect([...signatures]).toEqual([
      ['same', 'first'],
      ['new', 'later'],
    ])
  })

  test('lets manual configs win and keeps the first duplicate plugin', () => {
    const manualSignatures = new Map([['manual', 'manual-first']])
    const pluginSignatures = new Map<string, string>()

    expect(
      getPluginMcpConfigDeduplicationDecision({
        name: 'manual-duplicate',
        signature: 'manual',
        manualSignatures,
        pluginSignatures,
      }),
    ).toEqual({
      type: 'suppress',
      duplicateOf: 'manual-first',
      duplicateKind: 'manual',
    })
    expect(
      getPluginMcpConfigDeduplicationDecision({
        name: 'plugin-first',
        signature: 'plugin',
        manualSignatures,
        pluginSignatures,
      }),
    ).toEqual({ type: 'keep' })
    expect(
      getPluginMcpConfigDeduplicationDecision({
        name: 'plugin-second',
        signature: 'plugin',
        manualSignatures,
        pluginSignatures,
      }),
    ).toEqual({
      type: 'suppress',
      duplicateOf: 'plugin-first',
      duplicateKind: 'plugin',
    })
    expect(
      getPluginMcpConfigDeduplicationDecision({
        name: 'sdk',
        signature: null,
        manualSignatures,
        pluginSignatures,
      }),
    ).toEqual({ type: 'keep' })
  })

  test('suppresses connectors only against manual signatures', () => {
    const manualSignatures = new Map([['manual', 'manual-slack']])
    expect(
      getClaudeAiMcpConfigDeduplicationDecision({
        signature: 'manual',
        manualSignatures,
      }),
    ).toEqual({ type: 'suppress', duplicateOf: 'manual-slack' })
    expect(
      getClaudeAiMcpConfigDeduplicationDecision({
        signature: 'connector-only',
        manualSignatures,
      }),
    ).toEqual({ type: 'keep' })
    expect(
      getClaudeAiMcpConfigDeduplicationDecision({
        signature: null,
        manualSignatures,
      }),
    ).toEqual({ type: 'keep' })
  })
})
