import { feature } from 'bun:bundle'
import {
  setMcpServerEnabled as updateServerEnablement,
  type McpServerEnablementDependencies,
} from '../application/mcp/updateServerEnablement.js'
import {
  isDefaultDisabledMcpServer as checkDefaultDisabledServer,
  isMcpServerDisabled as checkMcpServerDisabled,
} from '../domain/mcp/serverEnablement.js'
import {
  readMcpServerEnablementConfig,
  updateMcpServerEnablementConfig,
} from '../infrastructure/mcp/serverEnablement.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import type { ProjectConfig } from '../utils/config.js'

/* eslint-disable @typescript-eslint/no-require-imports */
const DEFAULT_DISABLED_MCP_SERVER = feature('CHICAGO_MCP')
  ? (require('../utils/computerUse/common.js') as typeof import('../utils/computerUse/common.js'))
      .COMPUTER_USE_MCP_SERVER_NAME
  : null
/* eslint-enable @typescript-eslint/no-require-imports */

export function isDefaultDisabledMcpServer(name: string): boolean {
  return checkDefaultDisabledServer({
    name,
    defaultDisabledServer: DEFAULT_DISABLED_MCP_SERVER,
  })
}

export function isMcpServerDisabled(name: string): boolean {
  return checkMcpServerDisabled({
    name,
    defaultDisabledServer: DEFAULT_DISABLED_MCP_SERVER,
    config: readMcpServerEnablementConfig(),
  })
}

const dependencies: McpServerEnablementDependencies<ProjectConfig> = {
  isDefaultDisabledServer: isDefaultDisabledMcpServer,
  isServerDisabled: isMcpServerDisabled,
  updateConfig: updateMcpServerEnablementConfig,
  recordBuiltinToggle: (name, enabled) =>
    logEvent('tengu_builtin_mcp_toggle', {
      serverName:
        name as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      enabled,
    }),
}

export function setMcpServerEnabled(name: string, enabled: boolean): void {
  updateServerEnablement(name, enabled, dependencies)
}
