import { addMemoryCorrectionHint } from '../../application/permissions/addMemoryCorrectionHint.js'
import { isAutoMemoryEnabled } from '../../memdir/paths.js'
import { getFeatureValue_CACHED_MAY_BE_STALE } from '../../services/analytics/growthbook.js'

const dependencies = {
  isAutoMemoryEnabled,
  isCorrectionHintEnabled: () =>
    getFeatureValue_CACHED_MAY_BE_STALE('tengu_amber_prism', false),
}

/** Apply rejection guidance through the configured memory and rollout adapters. */
export function withMemoryCorrectionHint(message: string): string {
  return addMemoryCorrectionHint(dependencies, message)
}
