export type DynamicMcpConfigValidationError = {
  path?: string
  message: string
}

export function formatDynamicMcpConfigValidationError(
  errors: readonly DynamicMcpConfigValidationError[],
): {
  debugMessage: string
  stderrMessage: string
} {
  const formattedErrors = errors
    .map(error => `${error.path ? `${error.path}: ` : ''}${error.message}`)
    .join('\n')
  return {
    debugMessage: `--mcp-config validation failed (${errors.length} errors): ${formattedErrors}`,
    stderrMessage: `Error: Invalid MCP configuration:\n${formattedErrors}\n`,
  }
}

export function formatBlockedDynamicMcpServersWarning(
  blocked: readonly string[],
): string | null {
  if (blocked.length === 0) return null
  const serverLabel = blocked.length === 1 ? 'server' : 'servers'
  return `Warning: MCP ${serverLabel} blocked by enterprise policy: ${blocked.join(', ')}\n`
}
