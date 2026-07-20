import {
  sendNotification as sendNotificationFlow,
  type NotificationOptions,
  type SendNotificationDependencies,
  type TerminalNotificationPort,
} from '../application/notifications/sendNotification.js'
import { isAppleTerminalBellDisabled } from '../infrastructure/notifications/appleTerminalBell.js'
import { generateKittyNotificationId } from '../infrastructure/notifications/kittyNotificationId.js'
import { recordNotificationMethodUsed } from '../infrastructure/notifications/notificationAnalytics.js'
import { getGlobalConfig } from '../utils/config.js'
import { env } from '../utils/env.js'
import { executeNotificationHooks } from './notificationHooks.js'

const dependencies: SendNotificationDependencies = {
  getPreferredChannel: () => getGlobalConfig().preferredNotifChannel,
  executeHooks: executeNotificationHooks,
  getTerminal: () => env.terminal,
  isAppleTerminalBellDisabled,
  generateKittyId: generateKittyNotificationId,
  recordMethodUsed: recordNotificationMethodUsed,
}

export type { NotificationOptions } from '../application/notifications/sendNotification.js'

export function sendNotification(
  notification: NotificationOptions,
  terminal: TerminalNotificationPort,
): Promise<void> {
  return sendNotificationFlow(dependencies, notification, terminal)
}
