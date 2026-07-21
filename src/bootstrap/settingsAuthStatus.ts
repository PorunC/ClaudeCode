import { createLoadAuthStatusUseCase } from '../application/status/loadAuthStatus.js'
import {
  loadAccountStatus,
  loadAPIProviderStatus,
} from '../infrastructure/status/authStatus.js'

/** Bind Settings authentication status loading to production readers. */
export const loadSettingsAuthStatus = createLoadAuthStatusUseCase({
  loadAccountStatus,
  loadAPIProviderStatus,
})
