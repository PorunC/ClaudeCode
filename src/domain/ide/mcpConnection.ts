export type IdeMcpConnection = Readonly<{
  name: string
  type: string
  config?: Readonly<{
    type?: string
    ideName?: string
  }>
}>

export function hasAccessToIDEExtensionDiffFeature(
  mcpClients: readonly IdeMcpConnection[],
): boolean {
  return mcpClients.some(
    client => client.type === 'connected' && client.name === 'ide',
  )
}

export function getConnectedIdeClient<
  Connection extends IdeMcpConnection,
>(
  mcpClients?: readonly Connection[],
): Extract<Connection, { type: 'connected' }> | undefined {
  const ideClient = mcpClients?.find(
    client => client.type === 'connected' && client.name === 'ide',
  )
  return ideClient?.type === 'connected'
    ? (ideClient as Extract<Connection, { type: 'connected' }>)
    : undefined
}
