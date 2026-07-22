export type McpXaaIdpEnvironmentComposition = Readonly<{
  getClientSecret(): string | undefined
}>

export type McpXaaIdpEnvironmentRuntime = Readonly<{
  getClientSecret(): string | undefined
}>

/** Bind the optional XAA IdP secret outside the MCP command presentation. */
export function createMcpXaaIdpEnvironment(
  composition: McpXaaIdpEnvironmentComposition,
): McpXaaIdpEnvironmentRuntime {
  return {
    getClientSecret: composition.getClientSecret,
  }
}

export const mcpXaaIdpEnvironment = createMcpXaaIdpEnvironment({
  getClientSecret: () => process.env.MCP_XAA_IDP_CLIENT_SECRET,
})
