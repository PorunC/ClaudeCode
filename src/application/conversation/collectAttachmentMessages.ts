export type AttachmentDescriptor = Readonly<{ type: string }>

export type CollectAttachmentMessagesDependencies<
  Attachment extends AttachmentDescriptor,
  Message,
> = Readonly<{
  collectAttachments(): Promise<readonly Attachment[]>
  reportAttachmentTypes(types: readonly string[]): void
  createMessage(attachment: Attachment): Message
}>

/** Collect, report, and envelope attachments without owning runtime I/O. */
export async function* collectAttachmentMessages<
  Attachment extends AttachmentDescriptor,
  Message,
>(
  dependencies: CollectAttachmentMessagesDependencies<Attachment, Message>,
): AsyncGenerator<Message, void> {
  const attachments = await dependencies.collectAttachments()
  if (attachments.length === 0) return

  dependencies.reportAttachmentTypes(attachments.map(attachment => attachment.type))

  for (const attachment of attachments) {
    yield dependencies.createMessage(attachment)
  }
}
