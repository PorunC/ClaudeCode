import { isEnvTruthy } from '../../utils/envUtils.js'

/** Resolve the process-level fast-mode kill switch. */
export function isFastModeEnabled(): boolean {
  return !isEnvTruthy(process.env.CLAUDE_CODE_DISABLE_FAST_MODE)
}
