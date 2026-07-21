import type { DetectedIDEInfo } from '../application/ide/discoverIdeConnections.js'
import {
  createInitializeIdeIntegrationUseCase,
  type IdeExtensionInstallationStatus,
} from '../application/ide/initializeIdeIntegration.js'
import {
  detectIDEs,
  findAvailableIDE,
} from '../bootstrap/ideConnectionDiscovery.js'
import { cleanupStaleIdeLockfiles } from '../bootstrap/ideLockfileCleanup.js'
import {
  getTerminalIdeType,
  isSupportedJetBrainsTerminal,
  isSupportedTerminal,
  isSupportedVSCodeTerminal,
} from '../bootstrap/ideTerminal.js'
import {
  detectRunningIDEs,
  detectRunningIDEsCached,
  resetDetectRunningIDEs,
} from '../bootstrap/ideRunningDetection.js'
import {
  isJetBrainsIde,
  isVSCodeIde,
  toIDEDisplayName,
  type IdeType,
} from '../domain/ide/identity.js'
import {
  isCursorInstalled,
  isIDEExtensionInstalled,
  isVSCodeInstalled,
  isWindsurfInstalled,
  maybeInstallIDEExtension,
} from '../infrastructure/ide/extensionInstallation.js'
import { isIdeAutoInstallEnabled } from '../infrastructure/ide/integrationSettings.js'
import {
  getIdeLockfilesPaths,
  getSortedIdeLockfiles,
} from '../infrastructure/ide/lockfileStorage.js'
import { hasIdeOnboardingDialogBeenShown } from '../infrastructure/ide/onboardingState.js'
import { callIdeRpc } from '../services/mcp/client.js'
import type {
  ConnectedMCPServer,
  MCPServerConnection,
} from '../services/mcp/types.js'
import { envDynamic } from './envDynamic.js'

// Compatibility export for callers that historically imported the MCP
// notification helper from the IDE utility module.
export {
  notifyIdeConnected as maybeNotifyIDEConnected,
} from '../services/mcp/ideConnectionNotification.js'
export { isJetBrainsIde, isVSCodeIde, toIDEDisplayName }
export type { IdeType }
export type { DetectedIDEInfo, IdeExtensionInstallationStatus }
export { getIdeLockfilesPaths, getSortedIdeLockfiles }
export { cleanupStaleIdeLockfiles }
export { detectIDEs, findAvailableIDE }
export {
  detectRunningIDEs,
  detectRunningIDEsCached,
  resetDetectRunningIDEs,
}
export {
  getTerminalIdeType,
  isSupportedJetBrainsTerminal,
  isSupportedTerminal,
  isSupportedVSCodeTerminal,
}
export {
  isCursorInstalled,
  isIDEExtensionInstalled,
  isVSCodeInstalled,
  isWindsurfInstalled,
  maybeInstallIDEExtension,
}

export function hasAccessToIDEExtensionDiffFeature(
  mcpClients: MCPServerConnection[],
): boolean {
  // Check if there's a connected IDE client in the provided MCP clients list
  return mcpClients.some(
    client => client.type === 'connected' && client.name === 'ide',
  )
}

export function getConnectedIdeName(
  mcpClients: MCPServerConnection[],
): string | null {
  const ideClient = mcpClients.find(
    client => client.type === 'connected' && client.name === 'ide',
  )
  return getIdeClientName(ideClient)
}

export function getIdeClientName(
  ideClient?: MCPServerConnection,
): string | null {
  const config = ideClient?.config
  return config?.type === 'sse-ide' || config?.type === 'ws-ide'
    ? config.ideName
    : isSupportedTerminal()
      ? toIDEDisplayName(envDynamic.terminal)
      : null
}

export { callIdeRpc }

/**
 * Gets the connected IDE client from a list of MCP clients
 * @param mcpClients - Array of wrapped MCP clients
 * @returns The connected IDE client, or undefined if not found
 */
export function getConnectedIdeClient(
  mcpClients?: MCPServerConnection[],
): ConnectedMCPServer | undefined {
  if (!mcpClients) {
    return undefined
  }

  const ideClient = mcpClients.find(
    client => client.type === 'connected' && client.name === 'ide',
  )

  // Type guard to ensure we return the correct type
  return ideClient?.type === 'connected' ? ideClient : undefined
}

/**
 * Notifies the IDE that a new prompt has been submitted.
 * This triggers IDE-specific actions like closing all diff tabs.
 */
export async function closeOpenDiffs(
  ideClient: ConnectedMCPServer,
): Promise<void> {
  try {
    await callIdeRpc('closeAllDiffTabs', {}, ideClient)
  } catch (_) {
    // Silently ignore errors when closing diff tabs
    // This prevents exceptions if the IDE doesn't support this operation
  }
}

export const initializeIdeIntegration =
  createInitializeIdeIntegrationUseCase<DetectedIDEInfo>({
    findAvailableIde: findAvailableIDE,
    isAutoInstallEnabled: isIdeAutoInstallEnabled,
    getTerminalIdeType,
    isIdeExtensionInstalled: isIDEExtensionInstalled,
    installIdeExtension: maybeInstallIDEExtension,
    hasOnboardingBeenShown: hasIdeOnboardingDialogBeenShown,
  })
