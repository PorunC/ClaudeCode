import * as React from 'react'
import { loadSettingsAuthStatus } from '../../bootstrap/settingsAuthStatus.js'
import {
  StatusPanel,
  type StatusPanelProps,
} from './StatusPanel.js'

export type StatusProps = Omit<StatusPanelProps, 'loadAuthStatus'>

export { loadSettingsDiagnostics as buildDiagnostics } from '../../bootstrap/settingsDiagnostics.js'

/** Compatibility facade for callers using the former Status entrypoint. */
export function Status(props: StatusProps): React.ReactNode {
  return (
    <StatusPanel
      {...props}
      loadAuthStatus={loadSettingsAuthStatus}
    />
  )
}
