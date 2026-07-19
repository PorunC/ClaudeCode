import type { McpServerEnablementConfig } from '../../domain/mcp/serverEnablement.js'
import { getCurrentProjectConfig } from '../../utils/config.js'

export function readMcpServerEnablementConfig(): McpServerEnablementConfig {
  return getCurrentProjectConfig()
}
