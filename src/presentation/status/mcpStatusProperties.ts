import { color } from '../../ink.js'
import type { ThemeName } from '../../utils/theme.js'

export type MCPStatusClient = Readonly<{
  name: string
  type: string
}>

export type MCPStatusProperty = Readonly<{
  label: string
  value: string
}>

/** Summarize non-IDE MCP connections without reading runtime state. */
export function formatMCPStatusProperties(
  clients: readonly MCPStatusClient[] = [],
  theme: ThemeName,
): MCPStatusProperty[] {
  const servers = clients.filter(client => client.name !== 'ide')
  if (!servers.length) return []

  const byState = {
    connected: 0,
    pending: 0,
    needsAuth: 0,
    failed: 0,
  }
  for (const server of servers) {
    if (server.type === 'connected') byState.connected += 1
    else if (server.type === 'pending') byState.pending += 1
    else if (server.type === 'needs-auth') byState.needsAuth += 1
    else byState.failed += 1
  }

  const parts: string[] = []
  if (byState.connected) {
    parts.push(color('success', theme)(`${byState.connected} connected`))
  }
  if (byState.needsAuth) {
    parts.push(color('warning', theme)(`${byState.needsAuth} need auth`))
  }
  if (byState.pending) {
    parts.push(color('inactive', theme)(`${byState.pending} pending`))
  }
  if (byState.failed) {
    parts.push(color('error', theme)(`${byState.failed} failed`))
  }

  return [
    {
      label: 'MCP servers',
      value: `${parts.join(', ')} ${color('inactive', theme)('· /mcp')}`,
    },
  ]
}
