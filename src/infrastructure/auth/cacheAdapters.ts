export { clearGroveCaches } from '../api/grove.js'
export { clearTrustedDeviceTokenCache as clearTrustedDeviceCache } from '../../bridge/trustedDevice.js'
export {
  clearRemoteManagedSettingsCache,
} from '../../services/remoteManagedSettings/index.js'
export { clearPolicyLimitsCache } from '../../services/policyLimits/index.js'
export { refreshGrowthBookAfterAuthChange as refreshGrowthBook } from '../../services/analytics/growthbook.js'
export { clearBetasCaches as clearBetasCache } from '../../utils/betas.js'
export { clearToolSchemaCache } from '../../utils/toolSchemaCache.js'
export { resetUserCache as clearUserCache } from '../../utils/user.js'

import { getClaudeAIOAuthTokens } from '../../utils/auth.js'

export function clearAuthTokenCache(): void {
  getClaudeAIOAuthTokens.cache?.clear?.()
}
