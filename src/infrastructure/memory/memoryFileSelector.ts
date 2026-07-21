import { mkdir } from 'fs/promises'
import { isAutoMemoryEnabled } from '../../memdir/paths.js'
import { logEvent } from '../../services/analytics/index.js'
import { isAutoDreamEnabled } from '../../services/autoDream/config.js'
import { readLastConsolidatedAt } from '../../services/autoDream/consolidationLock.js'
import { openPath } from '../../utils/browser.js'
import { updateSettingsForSource } from '../../utils/settings/settings.js'

export async function ensureMemorySelectorFolder(path: string): Promise<void> {
  await mkdir(path, { recursive: true })
}

export function openMemorySelectorFolder(path: string): Promise<boolean> {
  return openPath(path)
}

export function setAutoMemoryEnabled(enabled: boolean): void {
  updateSettingsForSource('userSettings', { autoMemoryEnabled: enabled })
}

export function trackAutoMemoryToggle(enabled: boolean): void {
  logEvent('tengu_auto_memory_toggled', { enabled })
}

export function setAutoDreamEnabled(enabled: boolean): void {
  updateSettingsForSource('userSettings', { autoDreamEnabled: enabled })
}

export function trackAutoDreamToggle(enabled: boolean): void {
  logEvent('tengu_auto_dream_toggled', { enabled })
}

export {
  isAutoDreamEnabled,
  isAutoMemoryEnabled,
  readLastConsolidatedAt,
}
