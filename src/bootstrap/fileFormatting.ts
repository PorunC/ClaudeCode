import {
  setLineNumberFormattingPort,
  type LineNumberFormattingPort,
} from '../application/ports/lineNumberFormatting.js'
import { getFeatureValue_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'

const COMPACT_LINE_PREFIX_KILLSWITCH =
  'tengu_compact_line_prefix_killswitch'

export type BooleanFeatureReader = (
  feature: string,
  defaultValue: boolean,
) => boolean

export function createLineNumberFormattingPort(
  readFeature: BooleanFeatureReader,
): LineNumberFormattingPort {
  return {
    isCompactLinePrefixEnabled: () =>
      !readFeature(COMPACT_LINE_PREFIX_KILLSWITCH, false),
  }
}

/** Install the live GrowthBook-backed formatting policy during Bootstrap. */
export function configureLineNumberFormatting(
  readFeature: BooleanFeatureReader = getFeatureValue_CACHED_MAY_BE_STALE,
): void {
  setLineNumberFormattingPort(createLineNumberFormattingPort(readFeature))
}
