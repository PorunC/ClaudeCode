import {
  createCollectRemoteSessions,
  type CollectRemoteSessions,
} from '../application/insights/collectRemoteSessions.js'
import {
  homespaceSessionSource,
  type HomespaceSessionSource,
} from '../infrastructure/insights/homespaceSessionSource.js'
import { insightsContext } from './insightsContext.js'

export type InsightsRemoteSessionRuntime = Readonly<{
  isEnabled(): boolean
  listRunningHosts(): Promise<string[]>
  collectAll: CollectRemoteSessions
}>

export type InsightsRemoteSessionComposition = Readonly<{
  getUserType(): string | undefined
  source: HomespaceSessionSource
}>

const disabledSource: HomespaceSessionSource = {
  listRunningHosts: async () => [],
  countSessions: async () => 0,
  copySessions: async () => ({ copied: 0, skipped: 0 }),
}

/** Preserve the restored load-time gate for adapters and runtime gate for UI. */
export function createInsightsRemoteSessionRuntime(
  composition: InsightsRemoteSessionComposition,
): InsightsRemoteSessionRuntime {
  const source =
    composition.getUserType() === 'ant'
      ? composition.source
      : disabledSource
  return {
    isEnabled: () => composition.getUserType() === 'ant',
    listRunningHosts: source.listRunningHosts,
    collectAll: createCollectRemoteSessions({
      listRunningHosts: source.listRunningHosts,
      countSessions: source.countSessions,
      copySessions: source.copySessions,
    }),
  }
}

export const insightsRemoteSessionRuntime =
  createInsightsRemoteSessionRuntime({
    getUserType: insightsContext.getUserType,
    source: homespaceSessionSource,
  })
