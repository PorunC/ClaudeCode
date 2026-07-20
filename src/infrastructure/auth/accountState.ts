import { clearLoggedOutAccountState } from '../../domain/auth/logoutState.js'
import {
  saveGlobalConfig,
  type GlobalConfig,
} from '../../utils/config.js'

export type PersistGlobalConfig = (
  update: (current: GlobalConfig) => GlobalConfig,
) => void

/** Persist the account-state transition after logout. */
export function clearPersistedAccountState(
  clearOnboarding: boolean,
  persist: PersistGlobalConfig = saveGlobalConfig,
): void {
  persist(current => clearLoggedOutAccountState(current, clearOnboarding))
}
