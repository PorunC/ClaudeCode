export type RemoteControlInboundContent = string | unknown[]

export type RemoteControlInboundMessageFields = Readonly<{
  content: RemoteControlInboundContent
  uuid?: string
}>

export type RemoteControlInboundPrompt = Readonly<{
  content: RemoteControlInboundContent
  uuid?: string
  skipSlashCommands: true
  bridgeOrigin: true
}>

export type RemoteControlInboundMessageHandler = (
  message: unknown,
) => Promise<void>

export type RemoteControlInboundMessageDependencies = Readonly<{
  extractFields(message: unknown): RemoteControlInboundMessageFields | undefined
  loadContentResolver(): Promise<
    (
      message: unknown,
      content: RemoteControlInboundContent,
    ) => Promise<RemoteControlInboundContent>
  >
  sanitizeContent(
    content: RemoteControlInboundContent,
  ): RemoteControlInboundContent
  publishPrompt(prompt: RemoteControlInboundPrompt): void
  onResolved(preview: string, uuid: string | undefined): void
  onError(error: unknown): void
}>

/** Resolve and publish one inbound remote-control prompt. */
export async function handleRemoteControlInboundMessage(
  message: unknown,
  dependencies: RemoteControlInboundMessageDependencies,
): Promise<void> {
  try {
    const fields = dependencies.extractFields(message)
    if (!fields) return

    const resolveContent = await dependencies.loadContentResolver()
    const sanitized = dependencies.sanitizeContent(fields.content)
    const content = await resolveContent(message, sanitized)
    const preview =
      typeof content === 'string'
        ? content.slice(0, 80)
        : `[${content.length} content blocks]`
    dependencies.onResolved(preview, fields.uuid)
    dependencies.publishPrompt({
      content,
      uuid: fields.uuid,
      skipSlashCommands: true,
      bridgeOrigin: true,
    })
  } catch (error) {
    dependencies.onError(error)
  }
}
