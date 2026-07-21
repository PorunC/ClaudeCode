import * as React from 'react'
import { loadOutputStyleCatalog } from '../../bootstrap/outputStyleCatalog.js'
import { loadSettingsAuthStatus } from '../../bootstrap/settingsAuthStatus.js'
import { loadSettingsDiagnostics } from '../../bootstrap/settingsDiagnostics.js'
import {
  SettingsPanel,
  type SettingsProps as SettingsPanelProps,
} from './SettingsPanel.js'

export type SettingsProps = Omit<
  SettingsPanelProps,
  | 'loadAuthStatus'
  | 'loadOutputStyleCatalog'
  | 'loadSettingsDiagnostics'
>

/** Compatibility facade for callers using the former Settings entrypoint. */
export function Settings(props: SettingsProps): React.ReactNode {
  return (
    <SettingsPanel
      {...props}
      loadAuthStatus={loadSettingsAuthStatus}
      loadSettingsDiagnostics={loadSettingsDiagnostics}
      loadOutputStyleCatalog={loadOutputStyleCatalog}
    />
  )
}
