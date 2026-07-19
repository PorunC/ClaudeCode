import type { ApiTelemetryMetadata } from '../../domain/telemetry/apiLogging.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../../services/analytics/index.js'
import { logOTelEvent } from '../../utils/telemetry/events.js'

type AnalyticsRecorder = (
  eventName: string,
  metadata: Record<
    string,
    AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS
  >,
) => void

export function recordApiLoggingEvent(
  eventName: string,
  metadata: ApiTelemetryMetadata,
  recorder: AnalyticsRecorder = logEvent,
): void {
  recorder(
    eventName,
    metadata as Record<
      string,
      AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS
    >,
  )
}

export function recordApiOpenTelemetryEvent(
  eventName: string,
  metadata: Record<string, string | undefined>,
  recorder: typeof logOTelEvent = logOTelEvent,
): Promise<void> {
  return recorder(eventName, metadata)
}
