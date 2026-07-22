export function getRemoteControlBypassModeError(input: {
  disabledByConfiguration: boolean
  availableForSession: boolean
}): string | undefined {
  if (input.disabledByConfiguration) {
    return 'Cannot set permission mode to bypassPermissions because it is disabled by settings or configuration'
  }
  if (!input.availableForSession) {
    return 'Cannot set permission mode to bypassPermissions because the session was not launched with --dangerously-skip-permissions'
  }
  return undefined
}

export function getRemoteControlAutoModeError(
  unavailableNotification: string | undefined,
): string {
  return unavailableNotification
    ? `Cannot set permission mode to auto: ${unavailableNotification}`
    : 'Cannot set permission mode to auto'
}
