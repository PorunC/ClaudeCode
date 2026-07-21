import React from 'react'
import type { ManagedSettingsApprovalDecision } from '../../application/remoteManagedSettings/security.js'
import { ManagedSettingsSecurityDialog } from '../../components/ManagedSettingsSecurityDialog/ManagedSettingsSecurityDialog.js'
import { render } from '../../ink.js'
import { KeybindingSetup } from '../../keybindings/KeybindingProviderSetup.js'
import { AppStateProvider } from '../../state/AppState.js'
import { getBaseRenderOptions } from '../../utils/renderOptions.js'
import type { SettingsJson } from '../../utils/settings/types.js'

/** Render the blocking managed-settings approval dialog and return the user's choice. */
export function requestManagedSettingsApproval(
  settings: SettingsJson,
  onDecision: ManagedSettingsApprovalDecision = () => {},
): Promise<boolean> {
  return new Promise<boolean>(resolve => {
    void (async () => {
      const { unmount } = await render(
        <AppStateProvider>
          <KeybindingSetup>
            <ManagedSettingsSecurityDialog
              settings={settings}
              onAccept={() => {
                onDecision(true)
                unmount()
                resolve(true)
              }}
              onReject={() => {
                onDecision(false)
                unmount()
                resolve(false)
              }}
            />
          </KeybindingSetup>
        </AppStateProvider>,
        getBaseRenderOptions(false),
      )
    })()
  })
}
