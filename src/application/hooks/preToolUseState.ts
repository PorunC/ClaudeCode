import type { PreToolUseResult } from '../ports/preToolUseResults.js'
import type { PermissionResult } from '../../types/permissions.js'

export type PreToolUseState = {
  processedInput: Record<string, unknown>
  hookPermissionResult: PermissionResult | undefined
  shouldPreventContinuation: boolean
  stopReason: string | undefined
}

export type PreToolUseTransition = {
  state: PreToolUseState
  stopped: boolean
}

/** Apply one PreToolUse protocol result without performing side effects. */
export function reducePreToolUseResult(
  state: PreToolUseState,
  result: PreToolUseResult,
): PreToolUseTransition {
  switch (result.type) {
    case 'hookPermissionResult':
      return {
        state: { ...state, hookPermissionResult: result.hookPermissionResult },
        stopped: false,
      }
    case 'hookUpdatedInput':
      return {
        state: { ...state, processedInput: result.updatedInput },
        stopped: false,
      }
    case 'preventContinuation':
      return {
        state: {
          ...state,
          shouldPreventContinuation: result.shouldPreventContinuation,
        },
        stopped: false,
      }
    case 'stopReason':
      return {
        state: { ...state, stopReason: result.stopReason },
        stopped: false,
      }
    case 'stop':
      return { state, stopped: true }
    case 'message':
    case 'additionalContext':
      return { state, stopped: false }
    default: {
      const _exhaustive: never = result
      return { state, stopped: false }
    }
  }
}
