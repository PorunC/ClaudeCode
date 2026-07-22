export type RemoteControlMessageForwarderDependencies<Handle, Message> =
  Readonly<{
    getHandle(): Handle | null
    getMessages(): readonly Message[]
    isForwardable(message: Message): boolean
    writeMessages(handle: Handle, messages: Message[]): void
    sendResult(handle: Handle): void
  }>

export type RemoteControlMessageForwarder = Readonly<{
  markCurrentMessagesForwarded(): void
  forwardMessages(): void
  completeTurn(): void
}>

/** Forward each eligible conversation message once to remote control. */
export function createRemoteControlMessageForwarder<Handle, Message>(
  dependencies: RemoteControlMessageForwarderDependencies<Handle, Message>,
): RemoteControlMessageForwarder {
  let lastForwardedIndex = 0

  function forwardMessages(): void {
    const handle = dependencies.getHandle()
    if (!handle) return

    const messages = dependencies.getMessages()
    const startIndex = Math.min(lastForwardedIndex, messages.length)
    const pendingMessages = messages
      .slice(startIndex)
      .filter(dependencies.isForwardable)
    lastForwardedIndex = messages.length

    if (pendingMessages.length > 0) {
      dependencies.writeMessages(handle, pendingMessages)
    }
  }

  return {
    markCurrentMessagesForwarded() {
      lastForwardedIndex = dependencies.getMessages().length
    },
    forwardMessages,
    completeTurn() {
      forwardMessages()
      const handle = dependencies.getHandle()
      if (handle) {
        dependencies.sendResult(handle)
      }
    },
  }
}
