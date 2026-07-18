import axios from 'axios'
import { getOauthConfig } from '../../constants/oauth.js'
import type { OAuthProfileResponse } from '../../services/oauth/types.js'
import { logError } from '../../utils/log.js'

export type OAuthProfileRequestOptions = {
  headers: Record<string, string>
  timeout: number
}

export type OAuthProfileClientDependencies = {
  getBaseApiUrl(): string
  get(
    url: string,
    options: OAuthProfileRequestOptions,
  ): Promise<{ data: OAuthProfileResponse }>
  reportError(error: Error): void
}

const defaultDependencies: OAuthProfileClientDependencies = {
  getBaseApiUrl: () => getOauthConfig().BASE_API_URL,
  get: (url, options) => axios.get<OAuthProfileResponse>(url, options),
  reportError: logError,
}

export async function getOauthProfileFromOauthToken(
  accessToken: string,
  dependencies: OAuthProfileClientDependencies = defaultDependencies,
): Promise<OAuthProfileResponse | undefined> {
  const endpoint = `${dependencies.getBaseApiUrl()}/api/oauth/profile`
  try {
    const response = await dependencies.get(endpoint, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    })
    return response.data
  } catch (error) {
    dependencies.reportError(error as Error)
  }
}
