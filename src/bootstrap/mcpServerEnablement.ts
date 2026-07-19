import { feature } from 'bun:bundle'
import {
  isDefaultDisabledMcpServer as checkDefaultDisabledServer,
  isMcpServerDisabled as checkMcpServerDisabled,
} from '../domain/mcp/serverEnablement.js'
import { readMcpServerEnablementConfig } from '../infrastructure/mcp/serverEnablement.js'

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
