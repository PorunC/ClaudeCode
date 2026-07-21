import {
  shouldShowIdeAutoConnectDialog,
  shouldShowIdeDisableAutoConnectDialog,
} from '../../domain/ide/autoConnectDialog.js'

export type IdeAutoConnectDialogPreferences = Readonly<{
  autoConnectIde?: boolean
  hasIdeAutoConnectDialogBeenShown?: boolean
}>

export type IdeAutoConnectDialogPreferenceUpdate = Readonly<{
  autoConnectIde: boolean
  hasIdeAutoConnectDialogBeenShown?: boolean
}>

export type IdeAutoConnectDialogDependencies = Readonly<{
  getPreferences(): IdeAutoConnectDialogPreferences
  isSupportedTerminal(): boolean
  savePreferences(update: IdeAutoConnectDialogPreferenceUpdate): void
}>

export type IdeAutoConnectDialogUseCases = Readonly<{
  shouldShowAutoConnectDialog(): boolean
  shouldShowDisableAutoConnectDialog(): boolean
  saveAutoConnectDialogChoice(autoConnect: boolean): void
  disableAutoConnect(): void
}>

export function createIdeAutoConnectDialogUseCases(
  dependencies: IdeAutoConnectDialogDependencies,
): IdeAutoConnectDialogUseCases {
  function getDialogState() {
    const preferences = dependencies.getPreferences()
    return {
      isSupportedTerminal: dependencies.isSupportedTerminal(),
      autoConnectIde: preferences.autoConnectIde,
      hasDialogBeenShown:
        preferences.hasIdeAutoConnectDialogBeenShown,
    }
  }

  return {
    shouldShowAutoConnectDialog: () =>
      shouldShowIdeAutoConnectDialog(getDialogState()),
    shouldShowDisableAutoConnectDialog: () =>
      shouldShowIdeDisableAutoConnectDialog(getDialogState()),
    saveAutoConnectDialogChoice: autoConnect => {
      dependencies.savePreferences({
        autoConnectIde: autoConnect,
        hasIdeAutoConnectDialogBeenShown: true,
      })
    },
    disableAutoConnect: () => {
      dependencies.savePreferences({ autoConnectIde: false })
    },
  }
}
