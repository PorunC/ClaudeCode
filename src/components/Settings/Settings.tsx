import * as React from 'react'
import { loadOutputStyleCatalog } from '../../bootstrap/outputStyleCatalog.js'
import { loadSettingsDiagnostics } from '../../bootstrap/settingsDiagnostics.js'
import { loadSettingsPrimaryStatus } from '../../bootstrap/settingsPrimaryStatus.js'
import { loadSettingsSandboxStatus } from '../../bootstrap/settingsSandboxStatus.js'
import {
  SettingsPanel,
  type SettingsProps as SettingsPanelProps,
} from './SettingsPanel.js'

export type SettingsProps = Omit<
  SettingsPanelProps,
  | 'loadPrimaryStatus'
  | 'loadSandboxStatus'
  | 'loadOutputStyleCatalog'
  | 'loadSettingsDiagnostics'
>

/** Compatibility facade for callers using the former Settings entrypoint. */
export function Settings(props: SettingsProps): React.ReactNode {
  return (
    <SettingsPanel
      {...props}
      loadPrimaryStatus={loadSettingsPrimaryStatus}
      loadSandboxStatus={loadSettingsSandboxStatus}
      loadSettingsDiagnostics={loadSettingsDiagnostics}
      loadOutputStyleCatalog={loadOutputStyleCatalog}
    />
  )
}
