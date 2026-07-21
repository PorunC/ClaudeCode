import type { UltraplanLauncher } from '../../application/ports/ultraplanLauncher.js'
import type { AppState } from '../../state/AppStateStore.js'

export type UltraplanRefinementLaunchInput = {
  plan: string
  getAppState(): AppState
  setAppState(update: (previous: AppState) => AppState): void
}

export type UltraplanRefinementInfrastructureDependencies = {
  launch: UltraplanLauncher
  enqueue(message: { value: string; mode: 'task-notification' }): void
  reportError(error: unknown): void
  createAbortController(): AbortController
}

export type UltraplanRefinementInfrastructure = {
  launch(input: UltraplanRefinementLaunchInput): Promise<string>
  publish(message: string): void
  report(error: unknown): void
}

/** Adapt injected Ultraplan and notification ports to the plan flow. */
export function createUltraplanRefinementInfrastructure(
  dependencies: UltraplanRefinementInfrastructureDependencies,
): UltraplanRefinementInfrastructure {
  return {
    launch: input =>
      dependencies.launch({
        blurb: '',
        seedPlan: input.plan,
        getAppState: input.getAppState,
        setAppState: input.setAppState,
        signal: dependencies.createAbortController().signal,
      }),
    publish: message =>
      dependencies.enqueue({
        value: message,
        mode: 'task-notification',
      }),
    report: dependencies.reportError,
  }
}
