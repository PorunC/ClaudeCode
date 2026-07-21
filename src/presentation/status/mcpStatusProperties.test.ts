import { describe, expect, test } from 'bun:test'
import stripAnsi from 'strip-ansi'
import { formatMCPStatusProperties } from './mcpStatusProperties.js'

describe('MCP status property presentation', () => {
  test('omits empty and IDE-only client lists', () => {
    expect(formatMCPStatusProperties([], 'dark')).toEqual([])
    expect(
      formatMCPStatusProperties(
        [{ name: 'ide', type: 'connected' }],
        'dark',
      ),
    ).toEqual([])
  })

  test('preserves state counts, ordering, and the MCP hint', () => {
    const properties = formatMCPStatusProperties(
      [
        { name: 'one', type: 'connected' },
        { name: 'two', type: 'connected' },
        { name: 'auth', type: 'needs-auth' },
        { name: 'wait', type: 'pending' },
        { name: 'bad', type: 'failed' },
        { name: 'off', type: 'disabled' },
        { name: 'ide', type: 'failed' },
      ],
      'dark',
    )

    expect(properties).toHaveLength(1)
    expect(properties[0]?.label).toBe('MCP servers')
    expect(stripAnsi(properties[0]?.value ?? '')).toBe(
      '2 connected, 1 need auth, 1 pending, 2 failed · /mcp',
    )
  })

  test('does not own MCP clients or Bootstrap state', async () => {
    const source = await Bun.file(
      new URL('./mcpStatusProperties.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('/services/')
    expect(source).not.toContain('/bootstrap/')
    expect(source).not.toContain('/infrastructure/')
    expect(source).not.toContain('useAppState')
  })
})
