import * as React from 'react'
import type { LoadSettingsDiagnostics } from '../../application/diagnostics/loadSettingsDiagnostics.js'
import type { LoadOutputStyleCatalog } from '../../application/outputStyles/loadOutputStyleCatalog.js'
import type { LoadAuthStatus } from '../../application/status/loadAuthStatus.js'
import {
  SettingsPanel,
  type SettingsDefaultTab,
} from '../../components/Settings/SettingsPanel.js'
import type { OutputStyleCatalog } from '../settings/OutputStylePicker.js'
import type { LocalJSXCommandCall } from '../../types/command.js'
import type { Diagnostic } from '../../utils/status.js'

export type SettingsCommandDependencies = Readonly<{
  loadAuthStatus: LoadAuthStatus
  loadSettingsDiagnostics: LoadSettingsDiagnostics<Diagnostic>
  loadOutputStyleCatalog: LoadOutputStyleCatalog<OutputStyleCatalog>
}>

/** Construct a Settings command around its composed output-style loader. */
export function createSettingsCommandCall(
  defaultTab: SettingsDefaultTab,
  dependencies: SettingsCommandDependencies,
): LocalJSXCommandCall {
  return async (onDone, context) => (
    <SettingsPanel
      onClose={onDone}
      context={context}
      defaultTab={defaultTab}
      loadAuthStatus={dependencies.loadAuthStatus}
      loadSettingsDiagnostics={dependencies.loadSettingsDiagnostics}
      loadOutputStyleCatalog={dependencies.loadOutputStyleCatalog}
    />
  )
}
