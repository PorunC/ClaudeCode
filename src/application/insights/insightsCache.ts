import type {
  SessionFacets,
  SessionMeta,
} from '../../domain/insights/sessionModels.js'

export type InsightsCache = Readonly<{
  getFacetsDirectory(): string
  loadFacets(sessionId: string): Promise<SessionFacets | null>
  saveFacets(facets: SessionFacets): Promise<void>
  loadSessionMeta(sessionId: string): Promise<SessionMeta | null>
  saveSessionMeta(meta: SessionMeta): Promise<void>
}>
