import type { IdeType } from '../../domain/ide/identity.js'

export type IdeAutoConnectInput = Readonly<{
  autoConnectIdeFlag?: boolean
  ideToInstallExtension: IdeType | null
}>

export type IdeAutoConnectDependencies = Readonly<{
  getConfiguredAutoConnect(): boolean | undefined
  isSupportedTerminal(): boolean
  getSsePort(): string | undefined
  isEnvironmentEnabled(): boolean
  isEnvironmentExplicitlyDisabled(): boolean
}>

/** Apply established auto-connect precedence while keeping runtime reads behind ports. */
export function shouldAutoConnectIde(
  dependencies: IdeAutoConnectDependencies,
  input: IdeAutoConnectInput,
): boolean {
  return Boolean(
    (dependencies.getConfiguredAutoConnect() ||
      input.autoConnectIdeFlag ||
      dependencies.isSupportedTerminal() ||
      dependencies.getSsePort() ||
      input.ideToInstallExtension ||
      dependencies.isEnvironmentEnabled()) &&
      !dependencies.isEnvironmentExplicitlyDisabled(),
  )
}
