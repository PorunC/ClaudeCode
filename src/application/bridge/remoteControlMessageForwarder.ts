export type RemoteControlMessageForwarderDependencies<Handle, Message> =
  Readonly<{
    getHandle(): Handle | null
    getMessages(): readonly Message[]
    isForwardable(message: Message): boolean
    writeMessages(handle: Handle, messages: Message[]): void
    sendResult(handle: Handle): void
    onCursorClamped?: (lastForwardedIndex: number, messageCount: number) => void
  }>

export type RemoteControlMessageForwarder = Readonly<{
  reset(): void
  markCurrentMessagesForwarded(messageCount?: number): void
  forwardMessages(): void
  sendResult(): void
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
    if (lastForwardedIndex > messages.length) {
      dependencies.onCursorClamped?.(lastForwardedIndex, messages.length)
    }
    const startIndex = Math.min(lastForwardedIndex, messages.length)
    const pendingMessages = messages
      .slice(startIndex)
      .filter(dependencies.isForwardable)
    lastForwardedIndex = messages.length

    if (pendingMessages.length > 0) {
      dependencies.writeMessages(handle, pendingMessages)
    }
  }

  function sendResult(): void {
    const handle = dependencies.getHandle()
    if (handle) {
      dependencies.sendResult(handle)
    }
  }

  return {
    reset() {
      lastForwardedIndex = 0
    },
    markCurrentMessagesForwarded(messageCount) {
      lastForwardedIndex = messageCount ?? dependencies.getMessages().length
    },
    forwardMessages,
    sendResult,
    completeTurn() {
      forwardMessages()
      sendResult()
    },
  }
}
