import { getSystemContext, getUserContext } from './conversationContext.js'
import {
  type DeferredPrefetchDependencies,
  startDeferredPrefetches as runDeferredPrefetches,
} from '../application/startup/deferredPrefetches.js'
import { initializeAnalyticsGates } from '../services/analytics/sink.js'
import { prefetchOfficialMcpUrls } from '../services/mcp/officialRegistry.js'
import { getRelevantTips } from '../services/tips/tipRegistry.js'
import { prefetchGcpCredentialsIfSafe } from '../utils/auth.js'
import { checkHasTrustDialogAccepted } from '../utils/config.js'
import { getCwd } from '../utils/cwd.js'
import { logForDiagnosticsNoPII } from '../utils/diagLogs.js'
import { isBareMode, isEnvTruthy } from '../utils/envUtils.js'
import { refreshModelCapabilities } from '../utils/model/modelCapabilities.js'
import { countFilesRoundedRg } from '../utils/ripgrep.js'
import { settingsChangeDetector } from '../infrastructure/settings/changeDetector.js'
import { skillChangeDetector } from '../utils/skills/skillChangeDetector.js'
import { initUser } from '../utils/user.js'
import { getIsNonInteractiveSession, getIsRemoteMode } from './state.js'
import { prefetchBedrockIfSafe } from './bedrockPrefetch.js'
import { executeConfigChangeHooks } from './configChangeHooks.js'

function prefetchSystemContextIfSafe(): void {
  if (getIsNonInteractiveSession()) {
    logForDiagnosticsNoPII('info', 'prefetch_system_context_non_interactive')
    void getSystemContext()
    return
  }

  if (checkHasTrustDialogAccepted()) {
    logForDiagnosticsNoPII('info', 'prefetch_system_context_has_trust')
    void getSystemContext()
  } else {
    logForDiagnosticsNoPII('info', 'prefetch_system_context_skipped_no_trust')
  }
}

const dependencies: DeferredPrefetchDependencies = {
  shouldSkipForFirstRender: () =>
    isEnvTruthy(process.env.CLAUDE_CODE_EXIT_AFTER_FIRST_RENDER),
  isBareMode,
  initUser,
  getUserContext,
  prefetchSystemContextIfSafe,
  getRelevantTips,
  shouldPrefetchBedrock: () =>
    isEnvTruthy(process.env.CLAUDE_CODE_USE_BEDROCK) &&
    !isEnvTruthy(process.env.CLAUDE_CODE_SKIP_BEDROCK_AUTH),
  prefetchBedrock: prefetchBedrockIfSafe,
  shouldPrefetchVertex: () =>
    isEnvTruthy(process.env.CLAUDE_CODE_USE_VERTEX) &&
    !isEnvTruthy(process.env.CLAUDE_CODE_SKIP_VERTEX_AUTH),
  prefetchVertex: prefetchGcpCredentialsIfSafe,
  countFiles: () =>
    countFilesRoundedRg(getCwd(), AbortSignal.timeout(3000), []),
  initializeAnalyticsGates,
  prefetchOfficialMcpUrls,
  refreshModelCapabilities,
  initializeSettingsChangeDetector: () =>
    settingsChangeDetector.initialize({
      isRemoteMode: getIsRemoteMode,
      runConfigChangeHooks: executeConfigChangeHooks,
    }),
  initializeSkillChangeDetector: () => skillChangeDetector.initialize(),
  isAntBuild: "external" === 'ant',
  startEventLoopStallDetector: () =>
    import('../utils/eventLoopStallDetector.js').then(module =>
      module.startEventLoopStallDetector(),
    ),
}

export function startDeferredPrefetches(): void {
  runDeferredPrefetches(dependencies)
}
