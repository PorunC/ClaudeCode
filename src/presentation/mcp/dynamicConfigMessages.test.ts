import { describe, expect, test } from 'bun:test'
import {
  formatBlockedDynamicMcpServersWarning,
  formatDynamicMcpConfigValidationError,
} from './dynamicConfigMessages.js'

describe('dynamic MCP config presentation', () => {
  test('formats validation diagnostics with paths and exact CLI prefixes', () => {
    expect(
      formatDynamicMcpConfigValidationError([
        { path: 'mcpServers.first', message: 'invalid first' },
        { message: 'invalid root' },
      ]),
    ).toEqual({
      debugMessage:
        '--mcp-config validation failed (2 errors): mcpServers.first: invalid first\ninvalid root',
      stderrMessage:
        'Error: Invalid MCP configuration:\nmcpServers.first: invalid first\ninvalid root\n',
    })
  })

  test('formats singular, plural, and empty policy warnings', () => {
    expect(formatBlockedDynamicMcpServersWarning([])).toBeNull()
    expect(formatBlockedDynamicMcpServersWarning(['one'])).toBe(
      'Warning: MCP server blocked by enterprise policy: one\n',
    )
    expect(formatBlockedDynamicMcpServersWarning(['one', 'two'])).toBe(
      'Warning: MCP servers blocked by enterprise policy: one, two\n',
    )
  })
})
