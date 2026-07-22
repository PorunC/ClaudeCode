import { mkdir, readFile, unlink, writeFile } from 'fs/promises'
import { join } from 'path'
import type { InsightsCache } from '../../application/insights/insightsCache.js'
import {
  isValidSessionFacets,
  type SessionFacets,
  type SessionMeta,
} from '../../domain/insights/sessionModels.js'
import { jsonParse, jsonStringify } from '../../utils/slowOperations.js'

export type InsightsCacheSystem = Readonly<{
  getClaudeConfigHomeDirectory(): string
  readUtf8(path: string): Promise<string>
  writeUtf8(path: string, content: string, mode: number): Promise<void>
  makeDirectory(path: string): Promise<void>
  removeFile(path: string): Promise<void>
  parseJson(content: string): unknown
  stringifyJson(value: unknown): string
}>

const fileSystem: Omit<
  InsightsCacheSystem,
  'getClaudeConfigHomeDirectory'
> = {
  readUtf8: path => readFile(path, { encoding: 'utf-8' }),
  writeUtf8: async (path, content, mode) => {
    await writeFile(path, content, {
      encoding: 'utf-8',
      mode,
    })
  },
  makeDirectory: async path => {
    await mkdir(path, { recursive: true })
  },
  removeFile: async path => {
    await unlink(path)
  },
  parseJson: jsonParse,
  stringifyJson: value => jsonStringify(value, null, 2),
}

export function createInsightsCache(
  getClaudeConfigHomeDirectory: () => string,
  overrides: Partial<
    Omit<InsightsCacheSystem, 'getClaudeConfigHomeDirectory'>
  > = {},
): InsightsCache {
  const system: InsightsCacheSystem = {
    getClaudeConfigHomeDirectory,
    ...fileSystem,
    ...overrides,
  }

  function getDataDirectory(): string {
    return join(system.getClaudeConfigHomeDirectory(), 'usage-data')
  }

  function getFacetsDirectory(): string {
    return join(getDataDirectory(), 'facets')
  }

  function getSessionMetaDirectory(): string {
    return join(getDataDirectory(), 'session-meta')
  }

  async function loadFacets(
    sessionId: string,
  ): Promise<SessionFacets | null> {
    const path = join(getFacetsDirectory(), `${sessionId}.json`)
    try {
      const parsed = system.parseJson(await system.readUtf8(path))
      if (!isValidSessionFacets(parsed)) {
        try {
          await system.removeFile(path)
        } catch {
          // Corrupt cache cleanup remains best effort.
        }
        return null
      }
      return parsed
    } catch {
      return null
    }
  }

  async function saveFacets(facets: SessionFacets): Promise<void> {
    try {
      await system.makeDirectory(getFacetsDirectory())
    } catch {
      // Preserve the legacy write attempt after directory errors.
    }
    await system.writeUtf8(
      join(getFacetsDirectory(), `${facets.session_id}.json`),
      system.stringifyJson(facets),
      0o600,
    )
  }

  async function loadSessionMeta(
    sessionId: string,
  ): Promise<SessionMeta | null> {
    const path = join(getSessionMetaDirectory(), `${sessionId}.json`)
    try {
      return system.parseJson(await system.readUtf8(path)) as SessionMeta
    } catch {
      return null
    }
  }

  async function saveSessionMeta(meta: SessionMeta): Promise<void> {
    try {
      await system.makeDirectory(getSessionMetaDirectory())
    } catch {
      // Preserve the legacy write attempt after directory errors.
    }
    await system.writeUtf8(
      join(getSessionMetaDirectory(), `${meta.session_id}.json`),
      system.stringifyJson(meta),
      0o600,
    )
  }

  return {
    getFacetsDirectory,
    loadFacets,
    saveFacets,
    loadSessionMeta,
    saveSessionMeta,
  }
}
