import React from 'react'
import { ManagedSettingsSecurityDialog } from '../../components/ManagedSettingsSecurityDialog/ManagedSettingsSecurityDialog.js'
import { render } from '../../ink.js'
import { KeybindingSetup } from '../../keybindings/KeybindingProviderSetup.js'
import { AppStateProvider } from '../../state/AppState.js'
import { getBaseRenderOptions } from '../../utils/renderOptions.js'
import type { SettingsJson } from '../../utils/settings/types.js'
import { logEvent } from '../../services/analytics/index.js'

/** Render the blocking managed-settings approval dialog and return the user's choice. */
export function requestManagedSettingsApproval(
  settings: SettingsJson,
): Promise<boolean> {
  logEvent('tengu_managed_settings_security_dialog_shown', {})

  return new Promise<boolean>(resolve => {
    void (async () => {
      const { unmount } = await render(
        <AppStateProvider>
          <KeybindingSetup>
            <ManagedSettingsSecurityDialog
              settings={settings}
              onAccept={() => {
                logEvent('tengu_managed_settings_security_dialog_accepted', {})
                unmount()
                resolve(true)
              }}
              onReject={() => {
                logEvent('tengu_managed_settings_security_dialog_rejected', {})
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
