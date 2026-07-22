export type McpSdkMessageTarget<Message> = Readonly<{
  name: string
  canDispatch: boolean
  dispatch(message: Message): void
}>

export type McpSdkMessageTargetsPort<Message> = Readonly<{
  getTargets(): readonly McpSdkMessageTarget<Message>[]
}>

export type ForwardMcpSdkMessageRequest<Message> = Readonly<{
  serverName: string
  message: Message
}>

/** Forward one SDK MCP control message through the composed dispatch port. */
export function forwardMcpSdkMessage<Message>(
  request: ForwardMcpSdkMessageRequest<Message>,
  targetsPort: McpSdkMessageTargetsPort<Message>,
): void {
  const target = targetsPort
    .getTargets()
    .find(candidate => candidate.name === request.serverName)
  if (!target?.canDispatch) return

  target.dispatch(request.message)
}
