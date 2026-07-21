import { getGlobalConfig } from '../../utils/config.js'
import { isEnvTruthy } from '../../utils/envUtils.js'

export type IdeIntegrationSettingsDependencies = Readonly<{
  getAutoInstallSetting(): boolean | undefined
  getSkipAutoInstallEnvironment(): string | undefined
}>

const productionDependencies: IdeIntegrationSettingsDependencies = {
  getAutoInstallSetting: () =>
    getGlobalConfig().autoInstallIdeExtension,
  getSkipAutoInstallEnvironment: () =>
    process.env.CLAUDE_CODE_IDE_SKIP_AUTO_INSTALL,
}

/** Read the persisted auto-install preference and its environment override. */
export function isIdeAutoInstallEnabled(
  dependencies: IdeIntegrationSettingsDependencies = productionDependencies,
): boolean {
  const shouldAutoInstall = dependencies.getAutoInstallSetting() ?? true
  return (
    !isEnvTruthy(dependencies.getSkipAutoInstallEnvironment()) &&
    shouldAutoInstall
  )
}
