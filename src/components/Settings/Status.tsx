import * as React from 'react'
import { loadSettingsIDEStatus } from '../../bootstrap/settingsIdeStatus.js'
import { loadSettingsModelDisplay } from '../../bootstrap/settingsModelDisplay.js'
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
  | 'loadModelDisplay'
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
      loadModelDisplay={loadSettingsModelDisplay}
      loadPrimaryStatus={loadSettingsPrimaryStatus}
      loadSandboxStatus={loadSettingsSandboxStatus}
      loadSettingsSources={loadSettingsSources}
    />
  )
}
