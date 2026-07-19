import axios from 'axios'

export type FirstTokenDateRequest = {
  baseApiUrl: string
  authHeaders: Record<string, string>
  userAgent: string
}

export type FirstTokenDateRequestOptions = {
  headers: Record<string, string>
  timeout: number
}

export type FirstTokenDateClientDependencies = {
  get(
    url: string,
    options: FirstTokenDateRequestOptions,
  ): Promise<{
    data?: { first_token_date?: unknown } | null
  }>
}

const defaultDependencies: FirstTokenDateClientDependencies = {
  get: (url, options) =>
    axios.get<{ first_token_date?: unknown } | null>(url, options),
}

/** Request the raw first-token date from the organization API. */
export async function requestFirstTokenDate(
  request: FirstTokenDateRequest,
  dependencies: FirstTokenDateClientDependencies = defaultDependencies,
): Promise<unknown> {
  const response = await dependencies.get(
    `${request.baseApiUrl}/api/organization/claude_code_first_token_date`,
    {
      headers: {
        ...request.authHeaders,
        'User-Agent': request.userAgent,
      },
      timeout: 10000,
    },
  )
  return response.data?.first_token_date ?? null
}
