export type ErrorDescriptor = {
  isError: boolean
  telemetryMessage?: string
  errnoCode?: string
  name?: string
}

/** Classify already-sanitized error details without depending on runtime types. */
export function classifyErrorDescriptor({
  isError,
  telemetryMessage,
  errnoCode,
  name,
}: ErrorDescriptor): string {
  if (telemetryMessage !== undefined) {
    return telemetryMessage.slice(0, 200)
  }
  if (errnoCode !== undefined) {
    return `Error:${errnoCode}`
  }
  if (isError && name && name !== 'Error' && name.length > 3) {
    return name.slice(0, 60)
  }
  return isError ? 'Error' : 'UnknownError'
}
