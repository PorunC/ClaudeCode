import { feature } from 'bun:bundle'
import memoize from 'lodash-es/memoize.js'
import {
  loadGitStatus,
  loadSystemContext,
  loadUserContext,
  type ContextDiagnostics,
} from '../application/context/conversationContext.js'
import { getLocalISODate } from '../constants/common.js'
import { readConversationGitSnapshot } from '../infrastructure/git/conversationSnapshot.js'
import {
  getAdditionalDirectoriesForClaudeMd,
  setCachedClaudeMdContent,
} from './state.js'
import {
  filterInjectedMemoryFiles,
  getClaudeMds,
  getMemoryFiles,
} from '../utils/claudemd.js'
import { logForDiagnosticsNoPII } from '../utils/diagLogs.js'
import { isBareMode, isEnvTruthy } from '../utils/envUtils.js'
import { getIsGit } from '../utils/git.js'
import { shouldIncludeGitInstructions } from '../utils/gitSettings.js'
import { logError } from '../utils/log.js'

let systemPromptInjection: string | null = null

const diagnostics: ContextDiagnostics = {
  now: Date.now,
  log: logForDiagnosticsNoPII,
}

export function getSystemPromptInjection(): string | null {
  return systemPromptInjection
}

export function setSystemPromptInjection(value: string | null): void {
  systemPromptInjection = value
  getUserContext.cache.clear?.()
  getSystemContext.cache.clear?.()
}

export const getGitStatus = memoize(() =>
  loadGitStatus({
    diagnostics,
    isTestEnvironment: () => process.env.NODE_ENV === 'test',
    isGitRepository: getIsGit,
    readSnapshot: readConversationGitSnapshot,
    reportError: logError,
  }),
)

export const getSystemContext = memoize(() =>
  loadSystemContext({
    diagnostics,
    shouldSkipGitStatus: () =>
      isEnvTruthy(process.env.CLAUDE_CODE_REMOTE) ||
      !shouldIncludeGitInstructions(),
    getGitStatus,
    isCacheBreakerEnabled: () =>
      feature('BREAK_CACHE_COMMAND') ? true : false,
    getSystemPromptInjection,
  }),
)

export const getUserContext = memoize(() =>
  loadUserContext({
    diagnostics,
    isClaudeMemoryDisabled: () =>
      isEnvTruthy(process.env.CLAUDE_CODE_DISABLE_CLAUDE_MDS),
    isBareMode,
    hasAdditionalDirectories: () =>
      getAdditionalDirectoriesForClaudeMd().length > 0,
    loadClaudeMemory: async () =>
      getClaudeMds(filterInjectedMemoryFiles(await getMemoryFiles())),
    cacheClaudeMemory: setCachedClaudeMdContent,
    getCurrentDate: getLocalISODate,
  }),
)
