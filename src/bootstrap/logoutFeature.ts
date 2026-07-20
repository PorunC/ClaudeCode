import { isEnvTruthy } from '../utils/envUtils.js'

/** Runtime gate for the logout command, kept out of the lazy command loader. */
export function isLogoutCommandEnabled(
  environment: { DISABLE_LOGOUT_COMMAND?: string } = process.env,
): boolean {
  return !isEnvTruthy(environment.DISABLE_LOGOUT_COMMAND)
}
