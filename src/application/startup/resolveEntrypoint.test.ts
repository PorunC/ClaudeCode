import { describe, expect, test } from 'bun:test'
import { resolveEntrypoint } from './resolveEntrypoint.js'

describe('startup entrypoint application policy', () => {
  test('keeps an entrypoint supplied by an outer runtime', () => {
    expect(
      resolveEntrypoint({
        existingEntrypoint: 'sdk-typescript',
        cliArgs: [],
        actionEnabled: true,
        isNonInteractive: true,
      }),
    ).toBeUndefined()
  })

  test('prioritizes MCP serve over other inferred modes', () => {
    expect(
      resolveEntrypoint({
        cliArgs: ['--debug', 'mcp', 'serve'],
        actionEnabled: true,
        isNonInteractive: true,
      }),
    ).toBe('mcp')
  })

  test('selects GitHub Action, SDK, or CLI entrypoints', () => {
    expect(
      resolveEntrypoint({
        cliArgs: [],
        actionEnabled: true,
        isNonInteractive: false,
      }),
    ).toBe('claude-code-github-action')
    expect(
      resolveEntrypoint({
        cliArgs: [],
        actionEnabled: false,
        isNonInteractive: true,
      }),
    ).toBe('sdk-cli')
    expect(
      resolveEntrypoint({
        cliArgs: [],
        actionEnabled: false,
        isNonInteractive: false,
      }),
    ).toBe('cli')
  })
})
