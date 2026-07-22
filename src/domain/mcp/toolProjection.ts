const ALLOWED_IDE_MCP_TOOL_NAMES = [
  'mcp__ide__executeCode',
  'mcp__ide__getDiagnostics',
]

/** Encode MCP tool input for the auto-mode security classifier. */
export function mcpToolInputToAutoClassifierInput(
  input: Record<string, unknown>,
  toolName: string,
): string {
  const keys = Object.keys(input)
  return keys.length > 0
    ? keys.map(key => `${key}=${String(input[key])}`).join(' ')
    : toolName
}

/** Normalize untrusted MCP metadata into a single deferred-tool hint line. */
export function normalizeMcpToolSearchHint(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  return value.replace(/\s+/g, ' ').trim() || undefined
}

/** MCP tools opt out of deferral only with an explicit boolean true. */
export function isMcpToolAlwaysLoaded(value: unknown): boolean {
  return value === true
}

/** Keep ordinary MCP tools and the established IDE tool allowlist. */
export function isIncludedMcpToolName(toolName: string): boolean {
  return (
    !toolName.startsWith('mcp__ide__') ||
    ALLOWED_IDE_MCP_TOOL_NAMES.includes(toolName)
  )
}
