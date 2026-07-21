export type Entrypoint =
  | 'mcp'
  | 'claude-code-github-action'
  | 'sdk-cli'
  | 'cli'

export type EntrypointResolutionInput = {
  existingEntrypoint?: string
  cliArgs: readonly string[]
  actionEnabled: boolean
  isNonInteractive: boolean
}

/** Resolve the startup entrypoint without reading or mutating runtime globals. */
export function resolveEntrypoint(
  input: EntrypointResolutionInput,
): Entrypoint | undefined {
  if (input.existingEntrypoint) return undefined

  const mcpIndex = input.cliArgs.indexOf('mcp')
  if (mcpIndex !== -1 && input.cliArgs[mcpIndex + 1] === 'serve') {
    return 'mcp'
  }
  if (input.actionEnabled) {
    return 'claude-code-github-action'
  }
  return input.isNonInteractive ? 'sdk-cli' : 'cli'
}
