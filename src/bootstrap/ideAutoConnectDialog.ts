import { createIdeAutoConnectDialogUseCases } from '../application/ide/autoConnectDialog.js'
import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js'
import { isSupportedTerminal } from './ideTerminal.js'

const useCases = createIdeAutoConnectDialogUseCases({
  getPreferences: () => {
    const config = getGlobalConfig()
    return {
      autoConnectIde: config.autoConnectIde,
      hasIdeAutoConnectDialogBeenShown:
        config.hasIdeAutoConnectDialogBeenShown,
    }
  },
  isSupportedTerminal,
  savePreferences: update => {
    saveGlobalConfig(current => ({ ...current, ...update }))
  },
})

export const disableIdeAutoConnect = useCases.disableAutoConnect
export const saveIdeAutoConnectDialogChoice =
  useCases.saveAutoConnectDialogChoice
export const shouldShowAutoConnectDialog =
  useCases.shouldShowAutoConnectDialog
export const shouldShowDisableAutoConnectDialog =
  useCases.shouldShowDisableAutoConnectDialog
