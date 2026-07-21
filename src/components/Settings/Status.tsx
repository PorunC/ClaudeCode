import * as React from 'react'
import { loadSettingsIDEStatus } from '../../bootstrap/settingsIdeStatus.js'
import { loadSettingsPrimaryStatus } from '../../bootstrap/settingsPrimaryStatus.js'
import { loadSettingsSandboxStatus } from '../../bootstrap/settingsSandboxStatus.js'
import { loadSettingsSources } from '../../bootstrap/settingsSources.js'
import {
  StatusPanel,
  type StatusPanelProps,
} from './StatusPanel.js'

export type StatusProps = Omit<
  StatusPanelProps,
  | 'loadIDEStatus'
  | 'loadPrimaryStatus'
  | 'loadSandboxStatus'
  | 'loadSettingsSources'
>

export { loadSettingsDiagnostics as buildDiagnostics } from '../../bootstrap/settingsDiagnostics.js'

/** Compatibility facade for callers using the former Status entrypoint. */
export function Status(props: StatusProps): React.ReactNode {
  return (
    <StatusPanel
      {...props}
      loadIDEStatus={loadSettingsIDEStatus}
      loadPrimaryStatus={loadSettingsPrimaryStatus}
      loadSandboxStatus={loadSettingsSandboxStatus}
      loadSettingsSources={loadSettingsSources}
    />
  )
}
