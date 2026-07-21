import * as React from 'react'
import {
  hasIdeOnboardingDialogBeenShown,
  ideOnboardingDialogRuntime,
} from '../bootstrap/ideOnboarding.js'
import {
  IdeOnboardingDialog as IdeOnboardingDialogView,
  type IdeOnboardingDialogProps,
} from '../presentation/ide/IdeOnboardingDialog.js'

export type { IdeOnboardingDialogProps } from '../presentation/ide/IdeOnboardingDialog.js'
export { hasIdeOnboardingDialogBeenShown }

/** Compatibility composition wrapper for the restored component path. */
export function IdeOnboardingDialog(
  props: IdeOnboardingDialogProps,
): React.ReactNode {
  return <IdeOnboardingDialogView {...props} {...ideOnboardingDialogRuntime} />
}
