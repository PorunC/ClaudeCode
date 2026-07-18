import { createApiRequestMetadata } from '../infrastructure/api/requestMetadata.js'
import { getOauthAccountInfo } from '../utils/auth.js'
import { getOrCreateUserID } from '../utils/config.js'
import { logForDebugging } from '../utils/debug.js'
import { safeParseJSON } from '../utils/json.js'
import { jsonStringify } from '../utils/slowOperations.js'
import { getSessionId } from './state.js'

export function getAPIMetadata(): { user_id: string } {
  // https://docs.google.com/document/d/1dURO9ycXXQCBS0V4Vhl4poDBRgkelFc5t2BNPoEgH5Q/edit?tab=t.0#heading=h.5g7nec5b09w5
  let extra: Record<string, unknown> = {}
  const extraStr = process.env.CLAUDE_CODE_EXTRA_METADATA
  if (extraStr) {
    const parsed = safeParseJSON(extraStr, false)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      extra = parsed as Record<string, unknown>
    } else {
      logForDebugging(
        `CLAUDE_CODE_EXTRA_METADATA env var must be a JSON object, but was given ${extraStr}`,
        { level: 'error' },
      )
    }
  }

  return createApiRequestMetadata(
    {
      extra,
      deviceId: getOrCreateUserID(),
      // Only include OAuth account UUID when actively using OAuth authentication.
      accountUuid: getOauthAccountInfo()?.accountUuid ?? '',
      sessionId: getSessionId(),
    },
    jsonStringify,
  )
}
