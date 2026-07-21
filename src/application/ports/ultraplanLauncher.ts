import type { AppState } from '../../state/AppStateStore.js'

export type UltraplanLaunchOptions = {
  blurb: string
  seedPlan?: string
  getAppState(): AppState
  setAppState(update: (previous: AppState) => AppState): void
  signal: AbortSignal
}

/** Port for launching the remote Ultraplan flow from composition. */
export type UltraplanLauncher = (
  options: UltraplanLaunchOptions,
) => Promise<string>
