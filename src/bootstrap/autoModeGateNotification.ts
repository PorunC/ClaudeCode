import type { AutoModeUnavailableReason } from '../domain/permissions/permissionModeTransitions.js'
import { getAutoModeUnavailableNotification as formatAutoModeUnavailableNotification } from '../presentation/permissions/autoModeGateNotification.js'

/** Bind the live user type to the pure auto-mode notification formatter. */
export function getAutoModeUnavailableNotification(
  reason: AutoModeUnavailableReason,
  userType = process.env.USER_TYPE,
): string {
  return formatAutoModeUnavailableNotification(reason, userType)
}
