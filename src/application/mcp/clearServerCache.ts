export type McpCacheableConnection = {
  type: string
  cleanup?: () => Promise<void>
}

export type ClearMcpServerCacheDependencies = {
  connect: () => Promise<McpCacheableConnection>
  clearConnectionCache: () => void
  clearToolsCache: () => void
  clearResourcesCache: () => void
  clearCommandsCache: () => void
  clearSkillsCache?: () => void
}

/** Disconnect a cached MCP server and invalidate its derived client data. */
export async function clearMcpServerCache(
  dependencies: ClearMcpServerCacheDependencies,
): Promise<void> {
  try {
    const connection = await dependencies.connect()
    if (connection.type === 'connected') {
      // Keep the legacy failure behavior if a malformed connected result has
      // no cleanup implementation: the catch still proceeds to invalidation.
      await connection.cleanup!()
    }
  } catch {
    // A failed connection or cleanup must not prevent stale cache removal.
  }

  dependencies.clearConnectionCache()
  dependencies.clearToolsCache()
  dependencies.clearResourcesCache()
  dependencies.clearCommandsCache()
  dependencies.clearSkillsCache?.()
}
