import { checkStatsigFeatureGate_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'

export type ThinkbackPlayGateCheck = (gate: string) => boolean

export function evaluateThinkbackPlayGate(
  checkGate: ThinkbackPlayGateCheck,
): boolean {
  return checkGate('tengu_thinkback')
}

/** Read the established cached gate each time command availability is checked. */
export function isThinkbackPlayEnabled(): boolean {
  return evaluateThinkbackPlayGate(
    checkStatsigFeatureGate_CACHED_MAY_BE_STALE,
  )
}
