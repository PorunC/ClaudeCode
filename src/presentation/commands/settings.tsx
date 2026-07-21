import * as React from 'react'
import type { LoadSettingsDiagnostics } from '../../application/diagnostics/loadSettingsDiagnostics.js'
import type { LoadOutputStyleCatalog } from '../../application/outputStyles/loadOutputStyleCatalog.js'
import type { LoadIDEStatus } from '../../application/status/loadIdeStatus.js'
import type { LoadModelDisplay } from '../../application/status/loadModelDisplay.js'
import type { LoadSandboxStatus } from '../../application/status/loadSandboxStatus.js'
import type { LoadSettingsPrimaryStatus } from '../../application/status/loadSettingsPrimaryStatus.js'
import type { LoadSettingsSources } from '../../application/status/loadSettingsSources.js'
import {
  SettingsPanel,
  type SettingsDefaultTab,
} from '../../components/Settings/SettingsPanel.js'
import type { OutputStyleCatalog } from '../settings/OutputStylePicker.js'
import type { LocalJSXCommandCall } from '../../types/command.js'
import type { Diagnostic } from '../status/statusTypes.js'

export type SettingsCommandDependencies = Readonly<{
  loadIDEStatus: LoadIDEStatus
  loadModelDisplay: LoadModelDisplay
  loadPrimaryStatus: LoadSettingsPrimaryStatus
  loadSandboxStatus: LoadSandboxStatus
  loadSettingsSources: LoadSettingsSources
  loadSettingsDiagnostics: LoadSettingsDiagnostics<Diagnostic>
  loadOutputStyleCatalog: LoadOutputStyleCatalog<OutputStyleCatalog>
}>

/** Construct a Settings command around its injected Application loaders. */
export function createSettingsCommandCall(
  defaultTab: SettingsDefaultTab,
  dependencies: SettingsCommandDependencies,
): LocalJSXCommandCall {
  return async (onDone, context) => (
    <SettingsPanel
      onClose={onDone}
      context={context}
      defaultTab={defaultTab}
      loadIDEStatus={dependencies.loadIDEStatus}
      loadModelDisplay={dependencies.loadModelDisplay}
      loadPrimaryStatus={dependencies.loadPrimaryStatus}
      loadSandboxStatus={dependencies.loadSandboxStatus}
      loadSettingsSources={dependencies.loadSettingsSources}
      loadSettingsDiagnostics={dependencies.loadSettingsDiagnostics}
      loadOutputStyleCatalog={dependencies.loadOutputStyleCatalog}
    />
  )
}
