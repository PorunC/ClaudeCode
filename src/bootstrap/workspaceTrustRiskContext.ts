import { homedir } from 'os'
import { createWorkspaceTrustRiskContextQuery } from '../application/permissions/workspaceTrustRiskContext.js'
import { getMcpConfigsByScope } from '../infrastructure/mcp/configScopes.js'
import {
  getApiKeyHelperSources,
  getAwsCommandsSources,
  getBashPermissionSources,
  getDangerousEnvVarsSources,
  getGcpCommandsSources,
  getHooksSources,
  getOtelHeadersHelperSources,
} from '../infrastructure/permissions/workspaceTrustRiskSources.js'
import { checkHasTrustDialogAccepted } from '../utils/config.js'
import { getCwd } from '../utils/cwd.js'
import { BASH_TOOL_NAME } from '../tools/BashTool/toolName.js'

function hasEntries(values: readonly unknown[]): boolean {
  return values.length > 0
}

/** Compose workspace trust risk readers from the production runtime. */
export const queryWorkspaceTrustRiskContext =
  createWorkspaceTrustRiskContextQuery({
    bashToolName: BASH_TOOL_NAME,
    hasProjectMcpServers: () =>
      Object.keys(getMcpConfigsByScope('project').servers).length > 0,
    hasHooks: () => hasEntries(getHooksSources()),
    hasBashPermission: () => hasEntries(getBashPermissionSources()),
    hasApiKeyHelper: () => hasEntries(getApiKeyHelperSources()),
    hasAwsCommands: () => hasEntries(getAwsCommandsSources()),
    hasGcpCommands: () => hasEntries(getGcpCommandsSources()),
    hasOtelHeadersHelper: () => hasEntries(getOtelHeadersHelperSources()),
    hasDangerousEnvVars: () => hasEntries(getDangerousEnvVarsSources()),
    isHomeDir: () => homedir() === getCwd(),
  })

/** Keep the established trust gate reader on the Bootstrap composition edge. */
export const hasAcceptedWorkspaceTrust = checkHasTrustDialogAccepted
