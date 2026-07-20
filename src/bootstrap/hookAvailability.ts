import type { HookEvent } from '../entrypoints/agentSdkTypes.js'
import type { AppState } from '../state/AppStateStore.js'
import { getHooksConfigFromSnapshot } from '../utils/hooks/hooksConfigSnapshot.js'
import { getRegisteredHooks } from './state.js'

/** Check whether a Hook event has any configured source before building input. */
export function hasHookForEvent(
  hookEvent: HookEvent,
  appState: AppState | undefined,
  sessionId: string,
): boolean {
  const snap = getHooksConfigFromSnapshot()?.[hookEvent]
  if (snap && snap.length > 0) return true
  const reg = getRegisteredHooks()?.[hookEvent]
  if (reg && reg.length > 0) return true
  if (appState?.sessionHooks.get(sessionId)?.hooks[hookEvent]) return true
  return false
}
