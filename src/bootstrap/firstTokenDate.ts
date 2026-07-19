import {
  fetchAndStoreFirstTokenDate,
  type FetchFirstTokenDateDependencies,
} from '../application/auth/fetchFirstTokenDate.js'
import { getOauthConfig } from '../constants/oauth.js'
import { isFirstTokenDateValid } from '../domain/auth/firstTokenDate.js'
import { requestFirstTokenDate } from '../infrastructure/auth/firstTokenDateClient.js'
import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js'
import { getAuthHeaders } from '../utils/http.js'
import { logError } from '../utils/log.js'
import { getClaudeCodeUserAgent } from '../utils/userAgent.js'

const dependencies: FetchFirstTokenDateDependencies = {
  getCachedFirstTokenDate: () =>
    getGlobalConfig().claudeCodeFirstTokenDate,
  getAuthHeaders,
  async requestFirstTokenDate(authHeaders) {
    const baseApiUrl = getOauthConfig().BASE_API_URL
    return requestFirstTokenDate({
      baseApiUrl,
      authHeaders,
      userAgent: getClaudeCodeUserAgent(),
    })
  },
  isFirstTokenDateValid,
  persistFirstTokenDate: firstTokenDate =>
    saveGlobalConfig(current => ({
      ...current,
      claudeCodeFirstTokenDate: firstTokenDate as string,
    })),
  reportError: logError,
}

export function fetchAndStoreClaudeCodeFirstTokenDate(): Promise<void> {
  return fetchAndStoreFirstTokenDate(dependencies)
}
