import {
  getGlobalConfig,
  saveGlobalConfig,
  type GlobalConfig,
} from '../../utils/config.js'
import { envDynamic } from '../../utils/envDynamic.js'

export type IdeOnboardingStateDependencies = {
  getConfig(): Pick<GlobalConfig, 'hasIdeOnboardingBeenShown'>
  saveConfig(updater: (current: GlobalConfig) => GlobalConfig): void
  getTerminal(): string | undefined
}

const productionDependencies: IdeOnboardingStateDependencies = {
  getConfig: getGlobalConfig,
  saveConfig: saveGlobalConfig,
  getTerminal: () => envDynamic.terminal,
}

export function hasIdeOnboardingDialogBeenShown(
  dependencies: IdeOnboardingStateDependencies = productionDependencies,
): boolean {
  const terminal = dependencies.getTerminal() || 'unknown'
  return dependencies.getConfig().hasIdeOnboardingBeenShown?.[terminal] === true
}

export function markIdeOnboardingDialogAsShown(
  dependencies: IdeOnboardingStateDependencies = productionDependencies,
): void {
  if (hasIdeOnboardingDialogBeenShown(dependencies)) return

  const terminal = dependencies.getTerminal() || 'unknown'
  dependencies.saveConfig(current => ({
    ...current,
    hasIdeOnboardingBeenShown: {
      ...current.hasIdeOnboardingBeenShown,
      [terminal]: true,
    },
  }))
}
