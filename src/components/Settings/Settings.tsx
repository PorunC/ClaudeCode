import * as React from 'react'
import { loadOutputStyleCatalog } from '../../bootstrap/outputStyleCatalog.js'
import { loadSettingsDiagnostics } from '../../bootstrap/settingsDiagnostics.js'
import { loadSettingsPrimaryStatus } from '../../bootstrap/settingsPrimaryStatus.js'
import {
  SettingsPanel,
  type SettingsProps as SettingsPanelProps,
} from './SettingsPanel.js'

export type SettingsProps = Omit<
  SettingsPanelProps,
  | 'loadPrimaryStatus'
  | 'loadOutputStyleCatalog'
  | 'loadSettingsDiagnostics'
>

/** Compatibility facade for callers using the former Settings entrypoint. */
export function Settings(props: SettingsProps): React.ReactNode {
  return (
    <SettingsPanel
      {...props}
      loadPrimaryStatus={loadSettingsPrimaryStatus}
      loadSettingsDiagnostics={loadSettingsDiagnostics}
      loadOutputStyleCatalog={loadOutputStyleCatalog}
    />
  )
}
