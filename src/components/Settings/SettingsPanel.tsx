// biome-ignore-all assist/source/organizeImports: ANT-ONLY import markers must not be reordered
import * as React from 'react'
import { Suspense, useState } from 'react'
import type { LoadSettingsDiagnostics } from '../../application/diagnostics/loadSettingsDiagnostics.js'
import type { LoadOutputStyleCatalog } from '../../application/outputStyles/loadOutputStyleCatalog.js'
import type { LoadIDEStatus } from '../../application/status/loadIdeStatus.js'
import type { LoadModelDisplay } from '../../application/status/loadModelDisplay.js'
import type { LoadSandboxStatus } from '../../application/status/loadSandboxStatus.js'
import type { LoadSettingsPrimaryStatus } from '../../application/status/loadSettingsPrimaryStatus.js'
import type { LoadSettingsSources } from '../../application/status/loadSettingsSources.js'
import type { OutputStyleCatalog } from '../../presentation/settings/OutputStylePicker.js'
import type { Diagnostic } from '../../presentation/status/statusTypes.js'
import { useKeybinding } from '../../keybindings/useKeybinding.js'
import { useExitOnCtrlCDWithKeybindings } from '../../hooks/useExitOnCtrlCDWithKeybindings.js'
import { useTerminalSize } from '../../hooks/useTerminalSize.js'
import {
  useIsInsideModal,
  useModalOrTerminalSize,
} from '../../context/modalContext.js'
import { Pane } from '../design-system/Pane.js'
import { Tabs, Tab } from '../design-system/Tabs.js'
import { StatusPanel } from './StatusPanel.js'
import { Config } from './Config.js'
import { Usage } from './Usage.js'
import type {
  LocalJSXCommandContext,
  CommandResultDisplay,
} from '../../commands.js'

export type SettingsDefaultTab = 'Status' | 'Config' | 'Usage' | 'Gates'

export type SettingsProps = {
  onClose: (
    result?: string,
    options?: { display?: CommandResultDisplay },
  ) => void
  context: LocalJSXCommandContext
  defaultTab: SettingsDefaultTab
  loadSettingsDiagnostics: LoadSettingsDiagnostics<Diagnostic>
  loadOutputStyleCatalog: LoadOutputStyleCatalog<OutputStyleCatalog>
  loadIDEStatus: LoadIDEStatus
  loadModelDisplay: LoadModelDisplay
  loadPrimaryStatus: LoadSettingsPrimaryStatus
  loadSandboxStatus: LoadSandboxStatus
  loadSettingsSources: LoadSettingsSources
}

export function SettingsPanel({
  onClose,
  context,
  defaultTab,
  loadSettingsDiagnostics,
  loadOutputStyleCatalog,
  loadIDEStatus,
  loadModelDisplay,
  loadPrimaryStatus,
  loadSandboxStatus,
  loadSettingsSources,
}: SettingsProps): React.ReactNode {
  const [selectedTab, setSelectedTab] = useState<string>(defaultTab)
  const [tabsHidden, setTabsHidden] = useState(false)
  const [configOwnsEsc, setConfigOwnsEsc] = useState(false)
  const [gatesOwnsEsc, setGatesOwnsEsc] = useState(false)
  const insideModal = useIsInsideModal()
  const { rows } = useModalOrTerminalSize(useTerminalSize())
  const contentHeight = insideModal
    ? rows + 1
    : Math.max(15, Math.min(Math.floor(rows * 0.8), 30))
  const [diagnosticsPromise] = useState(() =>
    loadSettingsDiagnostics().catch(() => []),
  )

  useExitOnCtrlCDWithKeybindings()

  const handleEscape = () => {
    if (tabsHidden) return
    onClose('Status dialog dismissed', { display: 'system' })
  }

  useKeybinding('confirm:no', handleEscape, {
    context: 'Settings',
    isActive:
      !tabsHidden &&
      !(selectedTab === 'Config' && configOwnsEsc) &&
      !(selectedTab === 'Gates' && gatesOwnsEsc),
  })

  const tabs = [
    <Tab key="status" title="Status">
      <StatusPanel
        context={context}
        diagnosticsPromise={diagnosticsPromise}
        loadIDEStatus={loadIDEStatus}
        loadModelDisplay={loadModelDisplay}
        loadPrimaryStatus={loadPrimaryStatus}
        loadSandboxStatus={loadSandboxStatus}
        loadSettingsSources={loadSettingsSources}
      />
    </Tab>,
    <Tab key="config" title="Config">
      <Suspense fallback={null}>
        <Config
          context={context}
          onClose={onClose}
          setTabsHidden={setTabsHidden}
          onIsSearchModeChange={setConfigOwnsEsc}
          contentHeight={contentHeight}
          loadOutputStyleCatalog={loadOutputStyleCatalog}
        />
      </Suspense>
    </Tab>,
    <Tab key="usage" title="Usage">
      <Usage />
    </Tab>,
    ...(false
      ? [
          <Tab key="gates" title="Gates">
            <Gates
              onOwnsEscChange={setGatesOwnsEsc}
              contentHeight={contentHeight}
            />
          </Tab>,
        ]
      : []),
  ]

  return (
    <Pane color="permission">
      <Tabs
        color="permission"
        selectedTab={selectedTab}
        onTabChange={setSelectedTab}
        hidden={tabsHidden}
        initialHeaderFocused={defaultTab !== 'Config' && defaultTab !== 'Gates'}
        contentHeight={tabsHidden || insideModal ? undefined : contentHeight}
      >
        {tabs}
      </Tabs>
    </Pane>
  )
}
