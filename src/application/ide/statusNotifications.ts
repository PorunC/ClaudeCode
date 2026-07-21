import {
  getIdeDisconnectedNotificationAction,
  getIdeInstallErrorNotificationAction,
  getIdeJetBrainsNotificationAction,
  hasReachedIdeStatusHintLimit,
  shouldRemoveIdeStatusHint,
  type IdeConnectionStatus,
  type IdeStatusHintAction,
  type IdeStatusNotificationAction,
  type IdeStatusNotificationFlag,
} from '../../domain/ide/statusNotifications.js'

export type IdeStatusNotificationDependencies = Readonly<{
  isRemoteMode(): boolean
  isSupportedTerminal(): boolean
  getHintShownCount(): number
  detectIdes(): Promise<readonly Readonly<{ name?: string }>[]>
  incrementHintShownCount(): void
}>

export type IdeStatusNotificationUseCases = Readonly<{
  getHintAction(input: Readonly<{
    ideStatus: IdeConnectionStatus
    showJetBrainsInfo: IdeStatusNotificationFlag
    hasShownHint: boolean
  }>): IdeStatusHintAction
  getDisconnectedAction(input: Readonly<{
    ideStatus: IdeConnectionStatus
    ideName: string | null
    showIDEInstallError: IdeStatusNotificationFlag
    showJetBrainsInfo: IdeStatusNotificationFlag
  }>): IdeStatusNotificationAction
  getJetBrainsAction(
    showJetBrainsInfo: IdeStatusNotificationFlag,
  ): IdeStatusNotificationAction
  getInstallErrorAction(
    showIDEInstallError: IdeStatusNotificationFlag,
  ): IdeStatusNotificationAction
  findHintIdeName(): Promise<string | null>
  recordHintShown(): void
}>

export function createIdeStatusNotificationUseCases(
  dependencies: IdeStatusNotificationDependencies,
): IdeStatusNotificationUseCases {
  return {
    getHintAction: input => {
      if (dependencies.isRemoteMode()) return 'none'
      if (
        shouldRemoveIdeStatusHint({
          isSupportedTerminal: dependencies.isSupportedTerminal(),
          ideStatus: input.ideStatus,
          showJetBrainsInfo: input.showJetBrainsInfo,
        })
      ) {
        return 'remove'
      }
      if (input.hasShownHint) return 'none'
      return hasReachedIdeStatusHintLimit(
        dependencies.getHintShownCount(),
      )
        ? 'none'
        : 'schedule'
    },
    getDisconnectedAction: input =>
      dependencies.isRemoteMode()
        ? 'none'
        : getIdeDisconnectedNotificationAction(input),
    getJetBrainsAction: showJetBrainsInfo =>
      dependencies.isRemoteMode()
        ? 'none'
        : getIdeJetBrainsNotificationAction(showJetBrainsInfo),
    getInstallErrorAction: showIDEInstallError =>
      dependencies.isRemoteMode()
        ? 'none'
        : getIdeInstallErrorNotificationAction(showIDEInstallError),
    findHintIdeName: async () => {
      const infos = await dependencies.detectIdes()
      return infos[0]?.name ?? null
    },
    recordHintShown: dependencies.incrementHintShownCount,
  }
}
