import type { McpServerEnablementConfig } from '../../domain/mcp/serverEnablement.js'
import {
  getCurrentProjectConfig,
  saveCurrentProjectConfig,
  type ProjectConfig,
} from '../../utils/config.js'

export function readMcpServerEnablementConfig(): McpServerEnablementConfig {
  return getCurrentProjectConfig()
}

export function updateMcpServerEnablementConfig(
  updater: (config: ProjectConfig) => ProjectConfig,
): void {
  saveCurrentProjectConfig(updater)
}
