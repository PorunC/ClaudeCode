export type NotificationHookData = {
  message: string
  title?: string
  notificationType: string
}

export type NotificationHookInput = {
  hook_event_name: 'Notification'
  message: string
  title?: string
  notification_type: string
}

export type NotificationHookDependencies<BaseInput extends object> = Readonly<{
  createBaseHookInput(): BaseInput
  executeHooks(input: {
    hookInput: BaseInput & NotificationHookInput
    timeoutMs: number
    matchQuery: string
  }): Promise<unknown>
  defaultTimeoutMs: number
}>

/** Create the silent Notification Hook use case from explicit runtime ports. */
export function createNotificationHookUseCase<BaseInput extends object>(
  dependencies: NotificationHookDependencies<BaseInput>,
) {
  return async function executeNotificationHooks(
    notificationData: NotificationHookData,
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): Promise<void> {
    const { message, title, notificationType } = notificationData
    const hookInput: BaseInput & NotificationHookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'Notification',
      message,
      title,
      notification_type: notificationType,
    }

    await dependencies.executeHooks({
      hookInput,
      timeoutMs,
      matchQuery: notificationType,
    })
  }
}
