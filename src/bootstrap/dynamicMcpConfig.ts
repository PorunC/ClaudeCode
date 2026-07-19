import { feature } from 'bun:bundle'
import {
  loadDynamicMcpConfig as loadConfig,
  type DynamicMcpConfigDependencies,
  type DynamicMcpConfigLoadResult,
} from '../application/mcp/loadDynamicConfig.js'
import { filterMcpServersByPolicy } from './mcpServerPolicy.js'
import { dynamicMcpConfigSource } from '../infrastructure/mcp/dynamicConfigSource.js'
import type {
  McpServerConfig,
  ScopedMcpServerConfig,
} from '../services/mcp/types.js'
import {
  CLAUDE_IN_CHROME_MCP_SERVER_NAME,
  isClaudeInChromeMCPServer,
} from '../utils/claudeInChrome/common.js'
import type { ValidationError } from '../utils/settings/validation.js'

export type DynamicMcpConfigResult = DynamicMcpConfigLoadResult<
  ScopedMcpServerConfig & { scope: 'dynamic' },
  ValidationError
>

async function findReservedNameError(
  names: readonly string[],
): Promise<string | null> {
  if (names.some(isClaudeInChromeMCPServer)) {
    return `Invalid MCP configuration: "${CLAUDE_IN_CHROME_MCP_SERVER_NAME}" is a reserved MCP name.`
  }
  if (!feature('CHICAGO_MCP')) return null

  const { isComputerUseMCPServer, COMPUTER_USE_MCP_SERVER_NAME } =
    await import('../utils/computerUse/common.js')
  return names.some(isComputerUseMCPServer)
    ? `Invalid MCP configuration: "${COMPUTER_USE_MCP_SERVER_NAME}" is a reserved MCP name.`
    : null
}

const dependencies: DynamicMcpConfigDependencies<
  McpServerConfig,
  ScopedMcpServerConfig & { scope: 'dynamic' },
  ValidationError
> = {
  ...dynamicMcpConfigSource,
  findReservedNameError,
  filterByPolicy: filterMcpServersByPolicy,
}

export function loadDynamicMcpConfig(
  configArguments: readonly string[],
): Promise<DynamicMcpConfigResult> {
  return loadConfig(configArguments, dependencies)
}
