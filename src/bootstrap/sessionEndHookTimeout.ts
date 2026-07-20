import { resolveSessionEndHookTimeoutMs } from '../domain/hooks/sessionEndTimeout.js'
import { readSessionEndHookTimeoutOverride } from '../infrastructure/environment/sessionEndHookTimeout.js'

/**
 * Read the SessionEnd hook timeout for each shutdown/clear operation.
 * The configured value is both the per-hook timeout and overall signal budget.
 */
export function getSessionEndHookTimeoutMs(): number {
  return resolveSessionEndHookTimeoutMs(readSessionEndHookTimeoutOverride())
}
