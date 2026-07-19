import type { NotificationMethodMetadata } from '../../application/notifications/sendNotification.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../../services/analytics/index.js'

type EventRecorder = (
  eventName: string,
  metadata: Record<
    string,
    AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS
  >,
) => void

/** Adapt notification delivery metadata to the established analytics event. */
export function recordNotificationMethodUsed(
  metadata: NotificationMethodMetadata,
  recordEvent: EventRecorder = logEvent,
): void {
  recordEvent('tengu_notification_method_used', {
    configured_channel:
      metadata.configuredChannel as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    method_used:
      metadata.methodUsed as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    term: metadata.terminal as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  })
}
