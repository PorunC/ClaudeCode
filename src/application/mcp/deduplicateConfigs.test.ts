import { describe, expect, test } from 'bun:test'
import {
  dedupClaudeAiMcpServers,
  dedupPluginMcpServers,
} from './deduplicateConfigs.js'

type Config = { signature: string | null }

describe('MCP config deduplication application flow', () => {
  test('logs plugin suppression reasons and returns the legacy result shape', () => {
    const trace: string[] = []
    const result = dedupPluginMcpServers(
      {
        manualDuplicate: { signature: 'manual' },
        firstPlugin: { signature: 'plugin' },
        secondPlugin: { signature: 'plugin' },
      },
      { manual: { signature: 'manual' } },
      {
        getSignature: config => {
          trace.push(`signature:${config.signature}`)
          return config.signature
        },
        logDebug: message => trace.push(`log:${message}`),
      },
    )

    expect(result).toEqual({
      servers: { firstPlugin: { signature: 'plugin' } },
      suppressed: [
        { name: 'manualDuplicate', duplicateOf: 'manual' },
        { name: 'secondPlugin', duplicateOf: 'firstPlugin' },
      ],
    })
    expect(trace).toEqual([
      'signature:manual',
      'signature:manual',
      'log:Suppressing plugin MCP server "manualDuplicate": duplicates manually-configured "manual"',
      'signature:plugin',
      'signature:plugin',
      'log:Suppressing plugin MCP server "secondPlugin": duplicates earlier plugin server "firstPlugin"',
    ])
  })

  test('interleaves enablement and signatures before checking connectors', () => {
    const trace: string[] = []
    const result = dedupClaudeAiMcpServers(
      {
        duplicate: { signature: 'same' },
        retained: { signature: 'other' },
      },
      {
        enabled: { signature: 'same' },
        disabled: { signature: 'other' },
      },
      {
        isManualServerDisabled: name => {
          trace.push(`disabled:${name}`)
          return name === 'disabled'
        },
        getSignature: config => {
          trace.push(`signature:${config.signature}`)
          return config.signature
        },
        logDebug: message => trace.push(`log:${message}`),
      },
    )

    expect(result).toEqual({
      servers: { retained: { signature: 'other' } },
      suppressed: [{ name: 'duplicate', duplicateOf: 'enabled' }],
    })
    expect(trace).toEqual([
      'disabled:enabled',
      'signature:same',
      'disabled:disabled',
      'signature:same',
      'log:Suppressing claude.ai connector "duplicate": duplicates manually-configured "enabled"',
      'signature:other',
    ])
  })

  test('does not suppress a connector against only a disabled manual config', () => {
    const result = dedupClaudeAiMcpServers(
      { connector: { signature: 'same' } },
      { disabled: { signature: 'same' } },
      {
        isManualServerDisabled: () => true,
        getSignature: config => config.signature,
        logDebug: () => {
          throw new Error('unexpected log')
        },
      },
    )

    expect(result).toEqual({
      servers: { connector: { signature: 'same' } },
      suppressed: [],
    })
  })
})
