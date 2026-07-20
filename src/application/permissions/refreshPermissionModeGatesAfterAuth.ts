import type { AppState } from '../../state/AppStateStore.js'
import type { ToolPermissionContext } from '../../Tool.js'

export type SetPermissionGateAppState = (
  update: (previous: AppState) => AppState,
) => void

export type PermissionModeGateRefreshDependencies = {
  resetBypassPermissionsCheck(): void
  checkAndDisableBypassPermissionsIfNeeded(
    context: ToolPermissionContext,
    setAppState: SetPermissionGateAppState,
  ): Promise<void>
  isAutoModeGateEnabled(): boolean
  resetAutoModeGateCheck(): void
  checkAndDisableAutoModeIfNeeded(
    context: ToolPermissionContext,
    setAppState: SetPermissionGateAppState,
    fastMode?: boolean,
  ): Promise<void>
}

/** Re-run auth-scoped permission gates after the active account changes. */
export function refreshPermissionModeGatesAfterAuth(
  getAppState: () => AppState,
  setAppState: SetPermissionGateAppState,
  dependencies: PermissionModeGateRefreshDependencies,
): void {
  dependencies.resetBypassPermissionsCheck()
  const appState = getAppState()
  void dependencies.checkAndDisableBypassPermissionsIfNeeded(
    appState.toolPermissionContext,
    setAppState,
  )

  if (!dependencies.isAutoModeGateEnabled()) return

  dependencies.resetAutoModeGateCheck()
  void dependencies.checkAndDisableAutoModeIfNeeded(
    appState.toolPermissionContext,
    setAppState,
    appState.fastMode,
  )
}
