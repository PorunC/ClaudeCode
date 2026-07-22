import { isPolicyAllowed } from '../services/policyLimits/index.js'
import {
  getSubscriptionType,
  isOverageProvisioningAllowed,
} from '../utils/auth.js'
import { isEnvTruthy } from '../utils/envUtils.js'
import { isEssentialTrafficOnly } from '../utils/privacyLevel.js'

export type CommandAvailabilityEnvironment = Readonly<{
  USER_TYPE?: string
  CLAUDE_CODE_USE_BEDROCK?: string
  CLAUDE_CODE_USE_VERTEX?: string
  CLAUDE_CODE_USE_FOUNDRY?: string
  DISABLE_BUG_COMMAND?: string
  DISABLE_COMPACT?: string
  DISABLE_DOCTOR_COMMAND?: string
  DISABLE_EXTRA_USAGE_COMMAND?: string
  DISABLE_FEEDBACK_COMMAND?: string
  DISABLE_INSTALL_GITHUB_APP_COMMAND?: string
  DISABLE_LOGIN_COMMAND?: string
  DISABLE_UPGRADE_COMMAND?: string
}>

export type CommandAvailabilityComposition = Readonly<{
  getEnvironment(): CommandAvailabilityEnvironment
  isEssentialTrafficOnly(): boolean
  isPolicyAllowed(policy: 'allow_product_feedback'): boolean
  isOverageProvisioningAllowed(): boolean
  getSubscriptionType(): string | undefined
}>

export type CommandAvailability = Readonly<{
  isInternalUser(): boolean
  isCompactEnabled(): boolean
  isDoctorEnabled(): boolean
  isExtraUsageAllowed(): boolean
  isFeedbackEnabled(): boolean
  isInstallGitHubAppEnabled(): boolean
  isLoginEnabled(): boolean
  isUpgradeEnabled(): boolean
}>

/** Keep dynamic environment-driven command gates in Bootstrap composition. */
export function createCommandAvailability(
  composition: CommandAvailabilityComposition,
): CommandAvailability {
  return {
    isInternalUser: () => composition.getEnvironment().USER_TYPE === 'ant',
    isCompactEnabled: () =>
      !isEnvTruthy(composition.getEnvironment().DISABLE_COMPACT),
    isDoctorEnabled: () =>
      !isEnvTruthy(
        composition.getEnvironment().DISABLE_DOCTOR_COMMAND,
      ),
    isExtraUsageAllowed: () =>
      !isEnvTruthy(
        composition.getEnvironment().DISABLE_EXTRA_USAGE_COMMAND,
      ) && composition.isOverageProvisioningAllowed(),
    isFeedbackEnabled: () => {
      const environment = composition.getEnvironment()
      return !(
        isEnvTruthy(environment.CLAUDE_CODE_USE_BEDROCK) ||
        isEnvTruthy(environment.CLAUDE_CODE_USE_VERTEX) ||
        isEnvTruthy(environment.CLAUDE_CODE_USE_FOUNDRY) ||
        isEnvTruthy(environment.DISABLE_FEEDBACK_COMMAND) ||
        isEnvTruthy(environment.DISABLE_BUG_COMMAND) ||
        composition.isEssentialTrafficOnly() ||
        environment.USER_TYPE === 'ant' ||
        !composition.isPolicyAllowed('allow_product_feedback')
      )
    },
    isInstallGitHubAppEnabled: () =>
      !isEnvTruthy(
        composition.getEnvironment().DISABLE_INSTALL_GITHUB_APP_COMMAND,
      ),
    isLoginEnabled: () =>
      !isEnvTruthy(composition.getEnvironment().DISABLE_LOGIN_COMMAND),
    isUpgradeEnabled: () =>
      !isEnvTruthy(
        composition.getEnvironment().DISABLE_UPGRADE_COMMAND,
      ) && composition.getSubscriptionType() !== 'enterprise',
  }
}

export const commandAvailability = createCommandAvailability({
  getEnvironment: () => process.env,
  isEssentialTrafficOnly,
  isPolicyAllowed,
  isOverageProvisioningAllowed,
  getSubscriptionType,
})
