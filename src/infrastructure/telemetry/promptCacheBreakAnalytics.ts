import type { PromptCacheBreakTelemetry } from '../../domain/telemetry/promptCacheBreak.js'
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

/** Send the established prompt-cache-break analytics event. */
export function recordPromptCacheBreak(
  metadata: PromptCacheBreakTelemetry,
  recordEvent: EventRecorder = logEvent,
): void {
  recordEvent(
    'tengu_prompt_cache_break',
    metadata as unknown as Record<
      string,
      AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS
    >,
  )
}
