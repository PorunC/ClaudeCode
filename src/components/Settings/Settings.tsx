import * as React from 'react'
import { loadOutputStyleCatalog } from '../../bootstrap/outputStyleCatalog.js'
import { loadSettingsIDEStatus } from '../../bootstrap/settingsIdeStatus.js'
import { loadSettingsDiagnostics } from '../../bootstrap/settingsDiagnostics.js'
import { loadSettingsPrimaryStatus } from '../../bootstrap/settingsPrimaryStatus.js'
import { loadSettingsSandboxStatus } from '../../bootstrap/settingsSandboxStatus.js'
import { loadSettingsSources } from '../../bootstrap/settingsSources.js'
import {
  SettingsPanel,
  type SettingsProps as SettingsPanelProps,
} from './SettingsPanel.js'

export type SettingsProps = Omit<
  SettingsPanelProps,
  | 'loadIDEStatus'
  | 'loadPrimaryStatus'
  | 'loadSandboxStatus'
  | 'loadSettingsSources'
  | 'loadOutputStyleCatalog'
  | 'loadSettingsDiagnostics'
>

/** Compatibility facade for callers using the former Settings entrypoint. */
export function Settings(props: SettingsProps): React.ReactNode {
  return (
    <SettingsPanel
      {...props}
      loadIDEStatus={loadSettingsIDEStatus}
      loadPrimaryStatus={loadSettingsPrimaryStatus}
      loadSandboxStatus={loadSettingsSandboxStatus}
      loadSettingsSources={loadSettingsSources}
      loadSettingsDiagnostics={loadSettingsDiagnostics}
      loadOutputStyleCatalog={loadOutputStyleCatalog}
    />
  )
}
