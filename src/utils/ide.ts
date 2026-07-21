import type { DetectedIDEInfo } from '../application/ide/discoverIdeConnections.js'
import type { IdeExtensionInstallationStatus } from '../application/ide/initializeIdeIntegration.js'
import {
  detectIDEs,
  findAvailableIDE,
} from '../bootstrap/ideConnectionDiscovery.js'
import { initializeIdeIntegration } from '../bootstrap/ideIntegration.js'
import { cleanupStaleIdeLockfiles } from '../bootstrap/ideLockfileCleanup.js'
import {
  callIdeRpc,
  closeOpenDiffs,
  getConnectedIdeClient,
  getConnectedIdeName,
  getIdeClientName,
  hasAccessToIDEExtensionDiffFeature,
} from '../bootstrap/ideMcpConnection.js'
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
import {
  getIdeLockfilesPaths,
  getSortedIdeLockfiles,
} from '../infrastructure/ide/lockfileStorage.js'

// Compatibility export for callers that historically imported the MCP
// notification helper from the IDE utility module.
export {
  notifyIdeConnected as maybeNotifyIDEConnected,
} from '../infrastructure/ide/connectionNotification.js'
export { isJetBrainsIde, isVSCodeIde, toIDEDisplayName }
export type { IdeType }
export type { DetectedIDEInfo, IdeExtensionInstallationStatus }
export { getIdeLockfilesPaths, getSortedIdeLockfiles }
export { cleanupStaleIdeLockfiles }
export { detectIDEs, findAvailableIDE }
export { initializeIdeIntegration }
export {
  callIdeRpc,
  closeOpenDiffs,
  getConnectedIdeClient,
  getConnectedIdeName,
  getIdeClientName,
  hasAccessToIDEExtensionDiffFeature,
}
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
