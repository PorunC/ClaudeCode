import {
  hasIdeOnboardingDialogBeenShown as hasIdeOnboardingDialogBeenShownState,
  markIdeOnboardingDialogAsShown as markIdeOnboardingDialogAsShownState,
} from '../infrastructure/ide/onboardingState.js'
import type { IdeOnboardingDialogRuntime } from '../presentation/ide/IdeOnboardingDialog.js'
import { env } from '../utils/env.js'
import {
  getTerminalIdeType,
  isJetBrainsIde,
  toIDEDisplayName,
  type IdeType,
} from '../utils/ide.js'

export const hasIdeOnboardingDialogBeenShown =
  hasIdeOnboardingDialogBeenShownState
export const markIdeOnboardingDialogAsShown =
  markIdeOnboardingDialogAsShownState

export const ideOnboardingDialogRuntime: IdeOnboardingDialogRuntime = {
  getTerminalIdeType,
  isJetBrainsIde: ideType => isJetBrainsIde(ideType as IdeType | null),
  toIDEDisplayName,
  getPlatform: () => env.platform,
}
