import type {
  AccountStatusSnapshot,
  APIProviderStatus,
  LoadAccountStatus,
  LoadAPIProviderStatus,
} from './authStatus.js'

export type AuthStatusSnapshot = Readonly<{
  account: AccountStatusSnapshot
  apiProvider: APIProviderStatus
}>

export type LoadAuthStatus = () => AuthStatusSnapshot

export type LoadAuthStatusDependencies = Readonly<{
  loadAccountStatus: LoadAccountStatus
  loadAPIProviderStatus: LoadAPIProviderStatus
}>

/** Load authentication status facts in their established display order. */
export function createLoadAuthStatusUseCase(
  dependencies: LoadAuthStatusDependencies,
): LoadAuthStatus {
  return function loadAuthStatus() {
    const account = dependencies.loadAccountStatus()
    const apiProvider = dependencies.loadAPIProviderStatus()
    return { account, apiProvider }
  }
}
