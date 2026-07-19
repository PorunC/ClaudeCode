import {
  findMcpServerConfigByName,
  type FindMcpServerConfigDependencies,
} from '../application/mcp/findServerConfig.js'
import type { ScopedMcpServerConfig } from '../services/mcp/types.js'
import { isRestrictedToPluginOnly } from '../utils/settings/pluginOnlyPolicy.js'
import { getMcpConfigsByScope } from './mcpConfigScopes.js'

const dependencies: FindMcpServerConfigDependencies<ScopedMcpServerConfig> = {
  shouldUseEnterpriseScopeOnly: () => isRestrictedToPluginOnly('mcp'),
  readScope: getMcpConfigsByScope,
}

export function getMcpConfigByName(
  name: string,
): ScopedMcpServerConfig | null {
  return findMcpServerConfigByName(name, dependencies)
}
