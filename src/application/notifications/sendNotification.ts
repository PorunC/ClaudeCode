export type NotificationOptions = {
  message: string
  title?: string
  notificationType: string
}

export type TerminalNotificationPort = {
  notifyITerm2(opts: { message: string; title?: string }): void
  notifyKitty(opts: { message: string; title: string; id: number }): void
  notifyGhostty(opts: { message: string; title: string }): void
  notifyBell(): void
}

export type NotificationMethodMetadata = {
  configuredChannel: string
  methodUsed: string
  terminal: string | null
}

export type SendNotificationDependencies = {
  getPreferredChannel(): string
  executeHooks(notification: NotificationOptions): Promise<void>
  getTerminal(): string | null
  isAppleTerminalBellDisabled(): Promise<boolean>
  generateKittyId(): number
  recordMethodUsed(metadata: NotificationMethodMetadata): void
}

const DEFAULT_TITLE = 'Claude Code'

/** Coordinate hooks, terminal delivery, and analytics through explicit ports. */
export async function sendNotification(
  dependencies: SendNotificationDependencies,
  notification: NotificationOptions,
  terminal: TerminalNotificationPort,
): Promise<void> {
  const channel = dependencies.getPreferredChannel()

  await dependencies.executeHooks(notification)

  const methodUsed = await sendToChannel(
    dependencies,
    channel,
    notification,
    terminal,
  )

  dependencies.recordMethodUsed({
    configuredChannel: channel,
    methodUsed,
    terminal: dependencies.getTerminal(),
  })
}

async function sendToChannel(
  dependencies: SendNotificationDependencies,
  channel: string,
  options: NotificationOptions,
  terminal: TerminalNotificationPort,
): Promise<string> {
  const title = options.title || DEFAULT_TITLE

  try {
    switch (channel) {
      case 'auto':
        return sendAuto(dependencies, options, terminal)
      case 'iterm2':
        terminal.notifyITerm2(options)
        return 'iterm2'
      case 'iterm2_with_bell':
        terminal.notifyITerm2(options)
        terminal.notifyBell()
        return 'iterm2_with_bell'
      case 'kitty':
        terminal.notifyKitty({
          ...options,
          title,
          id: dependencies.generateKittyId(),
        })
        return 'kitty'
      case 'ghostty':
        terminal.notifyGhostty({ ...options, title })
        return 'ghostty'
      case 'terminal_bell':
        terminal.notifyBell()
        return 'terminal_bell'
      case 'notifications_disabled':
        return 'disabled'
      default:
        return 'none'
    }
  } catch {
    return 'error'
  }
}

async function sendAuto(
  dependencies: SendNotificationDependencies,
  options: NotificationOptions,
  terminal: TerminalNotificationPort,
): Promise<string> {
  const title = options.title || DEFAULT_TITLE

  switch (dependencies.getTerminal()) {
    case 'Apple_Terminal': {
      const bellDisabled =
        await dependencies.isAppleTerminalBellDisabled()
      if (bellDisabled) {
        terminal.notifyBell()
        return 'terminal_bell'
      }
      return 'no_method_available'
    }
    case 'iTerm.app':
      terminal.notifyITerm2(options)
      return 'iterm2'
    case 'kitty':
      terminal.notifyKitty({
        ...options,
        title,
        id: dependencies.generateKittyId(),
      })
      return 'kitty'
    case 'ghostty':
      terminal.notifyGhostty({ ...options, title })
      return 'ghostty'
    default:
      return 'no_method_available'
  }
}
