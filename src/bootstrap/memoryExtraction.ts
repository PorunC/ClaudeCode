import {
  setMemoryExtractionPolicyPort,
  type MemoryExtractionPolicyPort,
} from '../application/ports/memoryExtraction.js'
import { getFeatureValue_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'
import { getIsNonInteractiveSession } from './state.js'

const EXTRACT_MEMORIES_ROLLOUT = 'tengu_passport_quail'
const NON_INTERACTIVE_EXTRACTION_ROLLOUT = 'tengu_slate_thimble'

export type BooleanFeatureReader = (
  feature: string,
  defaultValue: boolean,
) => boolean

export function createMemoryExtractionPolicy(
  readFeature: BooleanFeatureReader,
  isNonInteractiveSession: () => boolean,
): MemoryExtractionPolicyPort {
  const isRolloutEnabled = () =>
    readFeature(EXTRACT_MEMORIES_ROLLOUT, false)

  return {
    isRolloutEnabled,
    isExtractModeActive: () => {
      if (!isRolloutEnabled()) {
        return false
      }
      return (
        !isNonInteractiveSession() ||
        readFeature(NON_INTERACTIVE_EXTRACTION_ROLLOUT, false)
      )
    },
  }
}

/** Install the live GrowthBook-backed extraction policy during Bootstrap. */
export function configureMemoryExtractionPolicy(
  readFeature: BooleanFeatureReader = getFeatureValue_CACHED_MAY_BE_STALE,
  isNonInteractiveSession: () => boolean = getIsNonInteractiveSession,
): void {
  setMemoryExtractionPolicyPort(
    createMemoryExtractionPolicy(readFeature, isNonInteractiveSession),
  )
}
