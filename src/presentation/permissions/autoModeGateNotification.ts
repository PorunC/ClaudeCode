import type { AutoModeUnavailableReason } from '../../domain/permissions/permissionModeTransitions.js'

export function getAutoModeUnavailableNotification(
  reason: AutoModeUnavailableReason,
  userType = process.env.USER_TYPE,
): string {
  let base: string
  switch (reason) {
    case 'settings':
      base = 'auto mode disabled by settings'
      break
    case 'circuit-breaker':
      base = 'auto mode is unavailable for your plan'
      break
    case 'model':
      base = 'auto mode unavailable for this model'
      break
  }
  return userType === 'ant' ? `${base} · #claude-code-feedback` : base
}
