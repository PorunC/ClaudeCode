import type {
  AuthStatusSnapshot,
  LoadAuthStatus,
} from './loadAuthStatus.js'

export type SettingsPrimaryStatusSnapshot = Readonly<{
  sessionId: string
  sessionTitle: string | undefined
  cwd: string
  authStatus: AuthStatusSnapshot
}>

export type LoadSettingsPrimaryStatus = () => SettingsPrimaryStatusSnapshot

export type SettingsPrimaryStatusDependencies = Readonly<{
  getSessionId(): string
  getSessionTitle(): string | undefined
  getCwd(): string
  loadAuthStatus: LoadAuthStatus
}>

/** Load the Settings primary status facts in their established display order. */
export function createLoadSettingsPrimaryStatusUseCase(
  dependencies: SettingsPrimaryStatusDependencies,
): LoadSettingsPrimaryStatus {
  return function loadSettingsPrimaryStatus() {
    const sessionId = dependencies.getSessionId()
    const sessionTitle = dependencies.getSessionTitle()
    const cwd = dependencies.getCwd()
    const authStatus = dependencies.loadAuthStatus()

    return { sessionId, sessionTitle, cwd, authStatus }
  }
}
