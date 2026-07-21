import type {
  PolicySettingsOrigin,
  SettingsSourcesSnapshot,
} from '../../application/status/loadSettingsSources.js'
import type { SettingSource } from '../../domain/settings/sources.js'

export type SettingsSourceProperty = Readonly<{
  label: string
  value: string[]
}>

function getSourceDisplayName(source: SettingSource): string {
  switch (source) {
    case 'userSettings':
      return 'User settings'
    case 'projectSettings':
      return 'Shared project settings'
    case 'localSettings':
      return 'Project local settings'
    case 'flagSettings':
      return 'Command line arguments'
    case 'policySettings':
      return 'Enterprise managed settings'
  }
}

function getPolicySourceDisplayName(
  origin: PolicySettingsOrigin,
  hasBase: boolean,
  hasDropIns: boolean,
): string | null {
  if (origin === null) return null

  switch (origin) {
    case 'remote':
      return 'Enterprise managed settings (remote)'
    case 'plist':
      return 'Enterprise managed settings (plist)'
    case 'hklm':
      return 'Enterprise managed settings (HKLM)'
    case 'file':
      if (hasBase && hasDropIns) {
        return 'Enterprise managed settings (file + drop-ins)'
      }
      if (hasDropIns) {
        return 'Enterprise managed settings (drop-ins)'
      }
      return 'Enterprise managed settings (file)'
    case 'hkcu':
      return 'Enterprise managed settings (HKCU)'
  }
}

/** Format Settings source facts without reading settings or filesystem state. */
export function formatSettingsSourceProperties(
  snapshot: SettingsSourcesSnapshot,
): SettingsSourceProperty[] {
  const presence = snapshot.managedFileSettingsPresence ?? {
    hasBase: false,
    hasDropIns: false,
  }
  const sourceNames = snapshot.sourcesWithSettings
    .map(source => {
      if (source === 'policySettings') {
        return getPolicySourceDisplayName(
          snapshot.policyOrigin,
          presence.hasBase,
          presence.hasDropIns,
        )
      }
      return getSourceDisplayName(source)
    })
    .filter((name): name is string => name !== null)

  return [
    {
      label: 'Setting sources',
      value: sourceNames,
    },
  ]
}
