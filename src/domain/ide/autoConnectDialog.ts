export type IdeAutoConnectDialogState = Readonly<{
  isSupportedTerminal: boolean
  autoConnectIde?: boolean
  hasDialogBeenShown?: boolean
}>

export function shouldShowIdeAutoConnectDialog(
  state: IdeAutoConnectDialogState,
): boolean {
  return (
    !state.isSupportedTerminal &&
    state.autoConnectIde !== true &&
    state.hasDialogBeenShown !== true
  )
}

export function shouldShowIdeDisableAutoConnectDialog(
  state: IdeAutoConnectDialogState,
): boolean {
  return !state.isSupportedTerminal && state.autoConnectIde === true
}
