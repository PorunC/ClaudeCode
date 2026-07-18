import { feature } from 'bun:bundle'
import {
  mergeExtraBodyOptions,
  parseExtraBodyParams,
  type JsonObject,
} from '../infrastructure/api/requestBody.js'
import { getFeatureValue_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'
import { shouldIncludeFirstPartyOnlyBetas } from '../utils/betas.js'
import { logForDebugging } from '../utils/debug.js'
import { errorMessage } from '../utils/errors.js'
import { safeParseJSON } from '../utils/json.js'

/** Compose environment and feature policy into extra API request parameters. */
export function getExtraBodyParams(betaHeaders?: string[]): JsonObject {
  const value = process.env.CLAUDE_CODE_EXTRA_BODY
  const parsed = parseExtraBodyParams(value, safeParseJSON)

  if (parsed.diagnostic?.kind === 'invalid-object') {
    logForDebugging(
      `CLAUDE_CODE_EXTRA_BODY env var must be a JSON object, but was given ${parsed.diagnostic.value}`,
      { level: 'error' },
    )
  } else if (parsed.diagnostic?.kind === 'parse-error') {
    logForDebugging(
      `Error parsing CLAUDE_CODE_EXTRA_BODY: ${errorMessage(parsed.diagnostic.error)}`,
      { level: 'error' },
    )
  }

  const antiDistillationEnabled = feature('ANTI_DISTILLATION_CC')
    ? process.env.CLAUDE_CODE_ENTRYPOINT === 'cli' &&
      shouldIncludeFirstPartyOnlyBetas() &&
      getFeatureValue_CACHED_MAY_BE_STALE(
        'tengu_anti_distill_fake_tool_injection',
        false,
      )
    : false

  return mergeExtraBodyOptions(
    parsed.body,
    betaHeaders,
    antiDistillationEnabled,
  )
}
