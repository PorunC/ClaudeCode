import {
  type GlobalConfig,
  getGlobalConfig,
  saveGlobalConfig,
} from '../../utils/config.js'

type ClaudeAiConnectionHistoryConfig = {
  claudeAiMcpEverConnected?: string[]
}

export type ClaudeAiConnectionHistoryStore<
  Config extends ClaudeAiConnectionHistoryConfig,
> = {
  get(): Config
  update(updater: (current: Config) => Config): void
}

/**
 * Records connectors that have connected successfully at least once.
 * Startup warnings use this history to distinguish a new unauthenticated
 * connector from a previously working connector that has regressed.
 */
export function createClaudeAiConnectionHistory<
  Config extends ClaudeAiConnectionHistoryConfig,
>(store: ClaudeAiConnectionHistoryStore<Config>): {
  markClaudeAiMcpConnected(name: string): void
  hasClaudeAiMcpEverConnected(name: string): boolean
} {
  return {
    markClaudeAiMcpConnected(name) {
      store.update(current => {
        const seen = current.claudeAiMcpEverConnected ?? []
        if (seen.includes(name)) return current
        return { ...current, claudeAiMcpEverConnected: [...seen, name] }
      })
    },
    hasClaudeAiMcpEverConnected(name) {
      return (store.get().claudeAiMcpEverConnected ?? []).includes(name)
    },
  }
}

const connectionHistory = createClaudeAiConnectionHistory<GlobalConfig>({
  get: getGlobalConfig,
  update: saveGlobalConfig,
})

export const markClaudeAiMcpConnected =
  connectionHistory.markClaudeAiMcpConnected
export const hasClaudeAiMcpEverConnected =
  connectionHistory.hasClaudeAiMcpEverConnected
