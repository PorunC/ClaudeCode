import { describe, expect, test } from 'bun:test'
import { selectMcpRuntimeConfigByName } from './runtimeConfigLookup.js'

describe('MCP runtime config lookup', () => {
  test('prefers configured state without inspecting runtime clients', () => {
    const configured = { source: 'configured' }
    const runtimeClient = {
      name: 'server',
      get config(): never {
        throw new Error('runtime config should not be read')
      },
    }

    expect(
      selectMcpRuntimeConfigByName({
        name: 'server',
        configuredConfig: configured,
        clientSources: [[runtimeClient]],
      }),
    ).toBe(configured)
  })

  test('uses caller-provided source precedence and the first matching client', () => {
    const initial = { source: 'initial' }
    const sdk = { source: 'sdk' }
    const dynamic = { source: 'dynamic' }
    const appState = { source: 'app-state' }
    const sources = [
      [
        { name: 'other', config: { source: 'other' } },
        { name: 'server', config: initial },
        { name: 'server', config: { source: 'later-initial' } },
      ],
      [{ name: 'server', config: sdk }],
      [{ name: 'server', config: dynamic }],
      [{ name: 'server', config: appState }],
    ]

    expect(
      selectMcpRuntimeConfigByName({
        name: 'server',
        configuredConfig: null,
        clientSources: sources,
      }),
    ).toBe(initial)
    expect(
      selectMcpRuntimeConfigByName({
        name: 'server',
        configuredConfig: null,
        clientSources: sources.slice(1),
      }),
    ).toBe(sdk)
  })

  test('continues after nullish source configs and returns null when absent', () => {
    const fallback = { source: 'fallback' }
    expect(
      selectMcpRuntimeConfigByName({
        name: 'server',
        configuredConfig: undefined,
        clientSources: [
          [{ name: 'server', config: undefined }],
          [{ name: 'server', config: fallback }],
        ],
      }),
    ).toBe(fallback)
    expect(
      selectMcpRuntimeConfigByName({
        name: 'missing',
        configuredConfig: null,
        clientSources: [[{ name: 'other', config: fallback }]],
      }),
    ).toBeNull()
  })

  test('keeps CLI, SDK, runtime, and external-system dependencies out of Domain', async () => {
    const source = await Bun.file(
      new URL('./runtimeConfigLookup.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('application/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
