export type HookTimingInfo = {
  command: unknown
  durationMs: unknown
}

/** Read optional command timing metadata from an attachment message. */
export function extractHookTimingInfo(
  message: unknown,
): HookTimingInfo | undefined {
  if (typeof message !== 'object' || message === null) return undefined
  if (!('type' in message) || message.type !== 'attachment') {
    return undefined
  }

  const attachment = 'attachment' in message ? message.attachment : undefined
  if (typeof attachment !== 'object' || attachment === null) {
    return undefined
  }
  if (
    !('command' in attachment) ||
    attachment.command === undefined ||
    !('durationMs' in attachment) ||
    attachment.durationMs === undefined
  ) {
    return undefined
  }

  return {
    command: attachment.command,
    durationMs: attachment.durationMs,
  }
}
