import {
  loadAccountStatus,
  loadAPIProviderStatus,
} from '../infrastructure/status/authStatus.js'
import {
  formatAccountStatusProperties,
  formatAPIProviderStatusProperties,
} from '../presentation/status/authStatusProperties.js'

/** Compose account status reads with terminal presentation formatting. */
export function buildAccountProperties() {
  const { accountInfo, isDemo } = loadAccountStatus()
  return formatAccountStatusProperties(accountInfo, isDemo)
}

/** Compose API provider status reads with terminal presentation formatting. */
export function buildAPIProviderProperties() {
  return formatAPIProviderStatusProperties(loadAPIProviderStatus())
}
