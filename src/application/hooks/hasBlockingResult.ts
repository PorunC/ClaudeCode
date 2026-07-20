import type { HookOutsideReplResult } from './runHooksOutsideRepl.js'

/** Return whether any non-REPL Hook result blocked its caller. */
export function hasBlockingResult(
  results: HookOutsideReplResult[],
): boolean {
  return results.some(result => result.blocked)
}
