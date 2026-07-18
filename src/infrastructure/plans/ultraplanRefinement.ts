import { launchUltraplan } from '../../commands/ultraplan.js'
import type { AppState } from '../../state/AppStateStore.js'
import { logError } from '../../utils/log.js'
import { enqueuePendingNotification } from '../../utils/messageQueueManager.js'

export type UltraplanRefinementLaunchInput = {
  plan: string
  getAppState(): AppState
  setAppState(update: (previous: AppState) => AppState): void
}

export type UltraplanRefinementInfrastructureDependencies = {
  launch: typeof launchUltraplan
  enqueue: typeof enqueuePendingNotification
  reportError: typeof logError
  createAbortController(): AbortController
}

export type UltraplanRefinementInfrastructure = {
  launch(input: UltraplanRefinementLaunchInput): Promise<string>
  publish(message: string): void
  report(error: unknown): void
}

const defaultDependencies: UltraplanRefinementInfrastructureDependencies = {
  launch: launchUltraplan,
  enqueue: enqueuePendingNotification,
  reportError: logError,
  createAbortController: () => new AbortController(),
}

/** Adapt the legacy Ultraplan command and notification queue to plan ports. */
export function createUltraplanRefinementInfrastructure(
  dependencies: UltraplanRefinementInfrastructureDependencies =
    defaultDependencies,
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

export const ultraplanRefinementInfrastructure =
  createUltraplanRefinementInfrastructure()
