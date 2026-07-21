import { isJetBrainsIde, type IdeType } from './identity.js'

export type IdeConnectionStatus =
  | 'connected'
  | 'disconnected'
  | 'pending'
  | null

export type IdeStatusNotificationFlag =
  | string
  | boolean
  | null
  | undefined

export type IdeStatusNotificationAction = 'none' | 'remove' | 'show'
export type IdeStatusHintAction = 'none' | 'remove' | 'schedule'

export type IdeStatusNotificationVisibilityInput = Readonly<{
  ideInstallationStatus: Readonly<{
    error?: string | null
    ideType?: IdeType | null
  }> | null
  ideSelection?: Readonly<{
    filePath?: string
    text?: string
    lineCount: number
  }>
  ideStatus: IdeConnectionStatus
}>

export function deriveIdeStatusNotificationVisibility(
  input: IdeStatusNotificationVisibilityInput,
) {
  const isJetBrains = input.ideInstallationStatus
    ? isJetBrainsIde(input.ideInstallationStatus.ideType)
    : false
  const installErrorOrJetBrains =
    input.ideInstallationStatus?.error || isJetBrains
  const shouldShowIdeSelection =
    input.ideStatus === 'connected' &&
    (input.ideSelection?.filePath ||
      (input.ideSelection?.text &&
        input.ideSelection.lineCount > 0))
  const shouldShowConnected =
    input.ideStatus === 'connected' && !shouldShowIdeSelection

  return {
    showIDEInstallError:
      installErrorOrJetBrains &&
      !isJetBrains &&
      !shouldShowConnected &&
      !shouldShowIdeSelection,
    showJetBrainsInfo:
      installErrorOrJetBrains &&
      isJetBrains &&
      !shouldShowConnected &&
      !shouldShowIdeSelection,
  }
}

export function shouldRemoveIdeStatusHint(input: Readonly<{
  isSupportedTerminal: boolean
  ideStatus: IdeConnectionStatus
  showJetBrainsInfo: IdeStatusNotificationFlag
}>): boolean {
  return (
    input.isSupportedTerminal ||
    input.ideStatus !== null ||
    Boolean(input.showJetBrainsInfo)
  )
}

export function hasReachedIdeStatusHintLimit(
  shownCount: number,
): boolean {
  return shownCount >= 5
}

export function getIdeDisconnectedNotificationAction(
  input: Readonly<{
    ideStatus: IdeConnectionStatus
    ideName: string | null
    showIDEInstallError: IdeStatusNotificationFlag
    showJetBrainsInfo: IdeStatusNotificationFlag
  }>,
): IdeStatusNotificationAction {
  return input.showIDEInstallError ||
    input.showJetBrainsInfo ||
    input.ideStatus !== 'disconnected' ||
    !input.ideName
    ? 'remove'
    : 'show'
}

export function getIdeJetBrainsNotificationAction(
  showJetBrainsInfo: IdeStatusNotificationFlag,
): IdeStatusNotificationAction {
  return showJetBrainsInfo ? 'show' : 'remove'
}

export function getIdeInstallErrorNotificationAction(
  showIDEInstallError: IdeStatusNotificationFlag,
): IdeStatusNotificationAction {
  return showIDEInstallError ? 'show' : 'remove'
}
