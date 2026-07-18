import {
  getGroveNoticeConfig,
  getGroveSettings,
  isQualifiedForGrove,
  markGroveNoticeViewed,
} from '../infrastructure/api/grove.js'
import {
  presentNonInteractiveGrove,
  type NonInteractiveGrovePresentationDependencies,
} from '../presentation/grove/nonInteractive.js'

export type NonInteractiveGroveRuntimeDependencies = Pick<
  NonInteractiveGrovePresentationDependencies,
  'logViewed' | 'writeToStderr' | 'gracefulShutdown'
>

/** Compose Grove's API adapters with the presentation-level runtime ports. */
export function createNonInteractiveGroveCheck(
  runtime: NonInteractiveGroveRuntimeDependencies,
): () => Promise<void> {
  return () =>
    presentNonInteractiveGrove({
      check: {
        getSettings: getGroveSettings,
        getConfig: getGroveNoticeConfig,
        now: Date.now,
      },
      markNoticeViewed: markGroveNoticeViewed,
      ...runtime,
    })
}

export { isQualifiedForGrove }
