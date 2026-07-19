export type McpConfigSignatureResolver<Config> = (
  config: Config,
) => string | null

export type McpConfigSuppression = {
  name: string
  duplicateOf: string
}

export function recordMcpConfigSignature(
  signatures: Map<string, string>,
  name: string,
  signature: string | null,
): void {
  if (signature && !signatures.has(signature)) {
    signatures.set(signature, name)
  }
}

export function indexMcpConfigSignatures<Config>(
  configs: Readonly<Record<string, Config>>,
  getSignature: McpConfigSignatureResolver<Config>,
): Map<string, string> {
  const signatures = new Map<string, string>()
  for (const [name, config] of Object.entries(configs)) {
    recordMcpConfigSignature(signatures, name, getSignature(config))
  }
  return signatures
}

export type PluginMcpConfigDeduplicationDecision =
  | { type: 'keep' }
  | {
      type: 'suppress'
      duplicateOf: string
      duplicateKind: 'manual' | 'plugin'
    }

export function getPluginMcpConfigDeduplicationDecision(input: {
  name: string
  signature: string | null
  manualSignatures: ReadonlyMap<string, string>
  pluginSignatures: Map<string, string>
}): PluginMcpConfigDeduplicationDecision {
  if (input.signature === null) return { type: 'keep' }

  const manualDuplicate = input.manualSignatures.get(input.signature)
  if (manualDuplicate !== undefined) {
    return {
      type: 'suppress',
      duplicateOf: manualDuplicate,
      duplicateKind: 'manual',
    }
  }
  const pluginDuplicate = input.pluginSignatures.get(input.signature)
  if (pluginDuplicate !== undefined) {
    return {
      type: 'suppress',
      duplicateOf: pluginDuplicate,
      duplicateKind: 'plugin',
    }
  }

  input.pluginSignatures.set(input.signature, input.name)
  return { type: 'keep' }
}

export function getClaudeAiMcpConfigDeduplicationDecision(input: {
  signature: string | null
  manualSignatures: ReadonlyMap<string, string>
}): { type: 'keep' } | { type: 'suppress'; duplicateOf: string } {
  const manualDuplicate =
    input.signature !== null
      ? input.manualSignatures.get(input.signature)
      : undefined
  return manualDuplicate === undefined
    ? { type: 'keep' }
    : { type: 'suppress', duplicateOf: manualDuplicate }
}
