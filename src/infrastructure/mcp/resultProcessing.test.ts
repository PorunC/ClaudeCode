import { describe, expect, test } from 'bun:test'
import {
  processMCPResult,
  transformMCPResult,
  transformResultContent,
} from './resultProcessing.js'

describe('MCP result processing', () => {
  test('normalizes toolResult and structuredContent envelopes', async () => {
    await expect(
      transformMCPResult({ toolResult: 42 }, 'search', 'server'),
    ).resolves.toEqual({
      content: '42',
      type: 'toolResult',
    })

    await expect(
      transformMCPResult(
        { structuredContent: { title: 'result', count: 2 } },
        'search',
        'server',
      ),
    ).resolves.toEqual({
      content: '{"title":"result","count":2}',
      type: 'structuredContent',
      schema: '{title: string, count: number}',
    })
  })

  test('projects text content and resource links into API blocks', async () => {
    await expect(
      transformMCPResult(
        {
          content: [
            { type: 'text', text: 'hello' },
            {
              type: 'resource_link',
              name: 'report',
              uri: 'file:///tmp/report.json',
              description: 'saved report',
            },
          ],
        },
        'search',
        'server',
      ),
    ).resolves.toEqual({
      content: [
        { type: 'text', text: 'hello' },
        {
          type: 'text',
          text: '[Resource link: report] file:///tmp/report.json (saved report)',
        },
      ],
      type: 'contentArray',
      schema: '[{type: string, text: string}]',
    })

    await expect(
      transformResultContent({ type: 'text', text: 'prompt text' }, 'server'),
    ).resolves.toEqual([{ type: 'text', text: 'prompt text' }])
  })

  test('bypasses large-output handling for IDE results', async () => {
    await expect(
      processMCPResult(
        { content: [{ type: 'text', text: 'diagnostics' }] },
        'getDiagnostics',
        'ide',
      ),
    ).resolves.toEqual([{ type: 'text', text: 'diagnostics' }])
  })

  test('rejects unknown response envelopes with a telemetry-safe error', async () => {
    await expect(
      transformMCPResult({ unexpected: true }, 'search', 'server'),
    ).rejects.toMatchObject({
      name: 'TelemetrySafeError',
      message: 'MCP server "server" tool "search": unexpected response format',
    })
  })

  test('preserves the legacy client facade identities', async () => {
    const legacy = await import('../../services/mcp/client.js')
    expect(legacy.processMCPResult).toBe(processMCPResult)
    expect(legacy.transformMCPResult).toBe(transformMCPResult)
    expect(legacy.transformResultContent).toBe(transformResultContent)
  })
})
