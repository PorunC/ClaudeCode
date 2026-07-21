import {
  shouldAutoConnectIde as shouldAutoConnectIdePolicy,
  type IdeAutoConnectInput,
} from '../application/ide/autoConnectIde.js'
import {
  createInitializeIdeIntegrationUseCase,
} from '../application/ide/initializeIdeIntegration.js'
import type { DetectedIDEInfo } from '../application/ide/discoverIdeConnections.js'
import {
  isIDEExtensionInstalled,
  maybeInstallIDEExtension,
} from '../infrastructure/ide/extensionInstallation.js'
import { isIdeAutoInstallEnabled } from '../infrastructure/ide/integrationSettings.js'
import { hasIdeOnboardingDialogBeenShown } from '../infrastructure/ide/onboardingState.js'
import { getGlobalConfig } from '../utils/config.js'
import { isEnvDefinedFalsy, isEnvTruthy } from '../utils/envUtils.js'
import { findAvailableIDE } from './ideConnectionDiscovery.js'
import {
  getTerminalIdeType,
  isSupportedTerminal,
} from './ideTerminal.js'

export const initializeIdeIntegration =
  createInitializeIdeIntegrationUseCase<DetectedIDEInfo>({
    findAvailableIde: findAvailableIDE,
    isAutoInstallEnabled: isIdeAutoInstallEnabled,
    getTerminalIdeType,
    isIdeExtensionInstalled: isIDEExtensionInstalled,
    installIdeExtension: maybeInstallIDEExtension,
    hasOnboardingBeenShown: hasIdeOnboardingDialogBeenShown,
  })

export function shouldAutoConnectIde(input: IdeAutoConnectInput): boolean {
  return shouldAutoConnectIdePolicy(
    {
      getConfiguredAutoConnect: () =>
        getGlobalConfig().autoConnectIde,
      isSupportedTerminal,
      getSsePort: () => process.env.CLAUDE_CODE_SSE_PORT,
      isEnvironmentEnabled: () =>
        isEnvTruthy(process.env.CLAUDE_CODE_AUTO_CONNECT_IDE),
      isEnvironmentExplicitlyDisabled: () =>
        isEnvDefinedFalsy(process.env.CLAUDE_CODE_AUTO_CONNECT_IDE),
    },
    input,
  )
}
