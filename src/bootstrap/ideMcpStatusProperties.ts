import type { IdeExtensionInstallationStatus } from '../application/ide/initializeIdeIntegration.js'
import { formatIDEStatusProperties } from '../presentation/status/ideStatusProperties.js'
import { formatMCPStatusProperties } from '../presentation/status/mcpStatusProperties.js'
import type { MCPServerConnection } from '../services/mcp/types.js'
import type { ThemeName } from '../utils/theme.js'
import { loadSettingsIDEStatus } from './settingsIdeStatus.js'

/** Compatibility composition for the former IDE status utility. */
export function buildIDEProperties(
  mcpClients: MCPServerConnection[],
  ideInstallationStatus: IdeExtensionInstallationStatus | null = null,
  theme: ThemeName,
) {
  return formatIDEStatusProperties(
    loadSettingsIDEStatus(mcpClients, ideInstallationStatus),
    theme,
  )
}

/** Compatibility composition for the former MCP status utility. */
export function buildMcpProperties(
  clients: MCPServerConnection[] = [],
  theme: ThemeName,
) {
  return formatMCPStatusProperties(clients, theme)
}
