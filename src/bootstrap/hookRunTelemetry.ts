import {
  buildHookRunTelemetrySummary,
  type HookRunTelemetrySummary,
  type HookTelemetryCandidate,
} from '../domain/hooks/runTelemetry.js'
import { ALLOWED_OFFICIAL_MARKETPLACE_NAMES } from '../utils/plugins/schemas.js'

/** Bind reserved marketplace identities to the pure Hook telemetry policy. */
export function summarizeHookRunTelemetry(
  hooks: HookTelemetryCandidate[],
): HookRunTelemetrySummary {
  return buildHookRunTelemetrySummary(
    hooks,
    ALLOWED_OFFICIAL_MARKETPLACE_NAMES,
  )
}
