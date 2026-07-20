const DEFAULT_SESSION_END_HOOK_TIMEOUT_MS = 1500

/** Resolve the SessionEnd timeout while preserving legacy parseInt semantics. */
export function resolveSessionEndHookTimeoutMs(
  override: string | undefined,
): number {
  const parsed = override ? parseInt(override, 10) : NaN
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_SESSION_END_HOOK_TIMEOUT_MS
}
