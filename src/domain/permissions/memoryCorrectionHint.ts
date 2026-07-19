const MEMORY_CORRECTION_HINT =
  "\n\nNote: The user's next message may contain a correction or preference. Pay close attention — if they explain what went wrong or how they'd prefer you to work, consider saving that to memory for future sessions."

/** Append the stable auto-memory guidance only when composition enables it. */
export function appendMemoryCorrectionHint(
  message: string,
  enabled: boolean,
): string {
  return enabled ? message + MEMORY_CORRECTION_HINT : message
}
