import type { ManagedSettingsSecurityEvent } from '../../application/remoteManagedSettings/security.js'
import { logEvent } from '../../services/analytics/index.js'

export type ManagedSettingsSecurityAnalytics = (
  eventName:
    | 'tengu_managed_settings_security_dialog_shown'
    | 'tengu_managed_settings_security_dialog_accepted'
    | 'tengu_managed_settings_security_dialog_rejected',
  metadata: Record<string, never>,
) => void

const eventNames: Record<
  ManagedSettingsSecurityEvent,
  Parameters<ManagedSettingsSecurityAnalytics>[0]
> = {
  shown: 'tengu_managed_settings_security_dialog_shown',
  accepted: 'tengu_managed_settings_security_dialog_accepted',
  rejected: 'tengu_managed_settings_security_dialog_rejected',
}

export function createManagedSettingsSecurityEventTracker(
  track: ManagedSettingsSecurityAnalytics,
): (event: ManagedSettingsSecurityEvent) => void {
  return event => track(eventNames[event], {})
}

export const trackManagedSettingsSecurityEvent =
  createManagedSettingsSecurityEventTracker((eventName, metadata) => {
    logEvent(eventName, metadata)
  })
