/** Provider-agnostic inputs used to construct an API client. */
export type ApiClientRequest<FetchOverride = unknown> = {
  apiKey?: string
  maxRetries: number
  model?: string
  fetchOverride?: FetchOverride
  source?: string
}

/** Application-facing factory contract implemented by an API adapter. */
export type ApiClientFactory<Client, FetchOverride = unknown> = (
  request: ApiClientRequest<FetchOverride>,
) => Promise<Client>
