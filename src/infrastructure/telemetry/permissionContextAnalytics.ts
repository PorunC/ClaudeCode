import type { PermissionContextTelemetry } from '../../application/telemetry/logPermissionContext.js'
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

/** Map collected permission context to the established internal event. */
export function recordPermissionContext(
  metadata: PermissionContextTelemetry,
  recordEvent: EventRecorder = logEvent,
): void {
  recordEvent('tengu_internal_record_permission_context', {
    moment:
      metadata.moment as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    namespace:
      metadata.namespace as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    toolPermissionContext:
      metadata.toolPermissionContext as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    containerId:
      metadata.containerId as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  })
}
