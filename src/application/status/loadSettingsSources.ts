import type { SettingSource } from '../../domain/settings/sources.js'

export type PolicySettingsOrigin =
  | 'remote'
  | 'plist'
  | 'hklm'
  | 'file'
  | 'hkcu'
  | null

export type ManagedFileSettingsPresence = Readonly<{
  hasBase: boolean
  hasDropIns: boolean
}>

export type SettingsSourcesSnapshot = Readonly<{
  sourcesWithSettings: readonly SettingSource[]
  policyOrigin: PolicySettingsOrigin
  managedFileSettingsPresence: ManagedFileSettingsPresence | null
}>

export type LoadSettingsSources = () => SettingsSourcesSnapshot

export type SettingsSourceReaderDependencies = Readonly<{
  getEnabledSettingSources(): readonly SettingSource[]
  getSettingsForSource(source: SettingSource): object | null
  getPolicySettingsOrigin(): PolicySettingsOrigin
  getManagedFileSettingsPresence(): ManagedFileSettingsPresence
}>

/** Load Settings source facts in their established sequential read order. */
export function createLoadSettingsSourcesUseCase(
  dependencies: SettingsSourceReaderDependencies,
): LoadSettingsSources {
  return function loadSettingsSources() {
    const enabledSources = dependencies.getEnabledSettingSources()
    const sourcesWithSettings: SettingSource[] = []

    for (const source of enabledSources) {
      const settings = dependencies.getSettingsForSource(source)
      if (settings !== null && Object.keys(settings).length > 0) {
        sourcesWithSettings.push(source)
      }
    }

    let policyOrigin: PolicySettingsOrigin = null
    let managedFileSettingsPresence: ManagedFileSettingsPresence | null = null

    if (sourcesWithSettings.includes('policySettings')) {
      policyOrigin = dependencies.getPolicySettingsOrigin()
      if (policyOrigin === 'file') {
        managedFileSettingsPresence =
          dependencies.getManagedFileSettingsPresence()
      }
    }

    return {
      sourcesWithSettings,
      policyOrigin,
      managedFileSettingsPresence,
    }
  }
}
