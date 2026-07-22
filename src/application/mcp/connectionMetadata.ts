export type McpConnectionMetadataClient<Capabilities, ServerVersion> = {
  getServerCapabilities: () => Capabilities | undefined
  getServerVersion: () => ServerVersion | undefined
  getInstructions: () => string | undefined
}

export type PrepareMcpConnectionMetadataOptions<Capabilities, ServerVersion> = {
  client: McpConnectionMetadataClient<Capabilities, ServerVersion>
  maxInstructionLength: number
  formatCapabilities: (
    capabilities: Capabilities | undefined,
    serverVersion: ServerVersion | undefined,
  ) => string
  logDebug: (message: string) => void
}

export type PreparedMcpConnectionMetadata<Capabilities, ServerVersion> = {
  capabilities: Capabilities | undefined
  serverVersion: ServerVersion | undefined
  instructions: string | undefined
}

/** Read connected-server metadata and apply the established instruction cap. */
export function prepareMcpConnectionMetadata<Capabilities, ServerVersion>(
  options: PrepareMcpConnectionMetadataOptions<Capabilities, ServerVersion>,
): PreparedMcpConnectionMetadata<Capabilities, ServerVersion> {
  const capabilities = options.client.getServerCapabilities()
  const serverVersion = options.client.getServerVersion()
  const rawInstructions = options.client.getInstructions()
  let instructions = rawInstructions

  if (
    rawInstructions &&
    rawInstructions.length > options.maxInstructionLength
  ) {
    instructions =
      rawInstructions.slice(0, options.maxInstructionLength) +
      '… [truncated]'
    options.logDebug(
      `Server instructions truncated from ${rawInstructions.length} to ${options.maxInstructionLength} chars`,
    )
  }

  options.logDebug(
    `Connection established with capabilities: ${options.formatCapabilities(capabilities, serverVersion)}`,
  )

  return { capabilities, serverVersion, instructions }
}
