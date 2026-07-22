import axios from 'axios'
import { getOauthConfig } from '../../constants/oauth.js'
import type {
  ImportTokenError,
  ImportTokenResult,
  RedactedGithubToken,
} from '../../application/remoteSetup/remoteSetup.js'
import { logForDebugging } from '../../utils/debug.js'
import { getOAuthHeaders, prepareApiRequest } from '../../utils/teleport/api.js'
import { fetchEnvironments } from '../../utils/teleport/environments.js'

const CCR_BYOC_BETA_HEADER = 'ccr-byoc-2025-07-29'

type ApiResponse = {
  status: number
  data?: unknown
}

export type RemoteSetupClientDependencies = Readonly<{
  prepareApiRequest(): Promise<{ accessToken: string; orgUUID: string }>
  getOauthConfig(): {
    BASE_API_URL: string
    CLAUDE_AI_ORIGIN: string
  }
  getOAuthHeaders(accessToken: string): Record<string, string>
  fetchEnvironments(): Promise<ReadonlyArray<unknown>>
  post(url: string, body: unknown, options: Record<string, unknown>): Promise<ApiResponse>
  isAxiosError(error: unknown): boolean
  logForDebugging(message: string, options: { level: 'error' }): void
}>

const defaultDependencies: RemoteSetupClientDependencies = {
  prepareApiRequest,
  getOauthConfig,
  getOAuthHeaders,
  fetchEnvironments,
  post: (url, body, options) => axios.post(url, body, options),
  isAxiosError: axios.isAxiosError,
  logForDebugging,
}

export async function importGithubToken(
  token: RedactedGithubToken,
  overrides: Partial<RemoteSetupClientDependencies> = {},
): Promise<
  | { ok: true; result: ImportTokenResult }
  | { ok: false; error: ImportTokenError }
> {
  const dependencies = { ...defaultDependencies, ...overrides }
  let accessToken: string, orgUUID: string
  try {
    ;({ accessToken, orgUUID } = await dependencies.prepareApiRequest())
  } catch {
    return { ok: false, error: { kind: 'not_signed_in' } }
  }

  const url = `${dependencies.getOauthConfig().BASE_API_URL}/v1/code/github/import-token`
  const headers = {
    ...dependencies.getOAuthHeaders(accessToken),
    'anthropic-beta': CCR_BYOC_BETA_HEADER,
    'x-organization-uuid': orgUUID,
  }

  try {
    const response = await dependencies.post(
      url,
      { token: token.reveal() },
      { headers, timeout: 15000, validateStatus: () => true },
    )
    if (response.status === 200) {
      return { ok: true, result: response.data as ImportTokenResult }
    }
    if (response.status === 400) {
      return { ok: false, error: { kind: 'invalid_token' } }
    }
    if (response.status === 401) {
      return { ok: false, error: { kind: 'not_signed_in' } }
    }
    dependencies.logForDebugging(`import-token returned ${response.status}`, { level: 'error' })
    return { ok: false, error: { kind: 'server', status: response.status } }
  } catch (error) {
    if (dependencies.isAxiosError(error)) {
      const code = (error as { code?: string }).code ?? 'unknown'
      dependencies.logForDebugging(`import-token network error: ${code}`, {
        level: 'error',
      })
    }
    return { ok: false, error: { kind: 'network' } }
  }
}

async function hasExistingEnvironment(
  dependencies: RemoteSetupClientDependencies,
): Promise<boolean> {
  try {
    const environments = await dependencies.fetchEnvironments()
    return environments.length > 0
  } catch {
    return false
  }
}

export async function createDefaultEnvironment(
  overrides: Partial<RemoteSetupClientDependencies> = {},
): Promise<boolean> {
  const dependencies = { ...defaultDependencies, ...overrides }
  let accessToken: string, orgUUID: string
  try {
    ;({ accessToken, orgUUID } = await dependencies.prepareApiRequest())
  } catch {
    return false
  }

  if (await hasExistingEnvironment(dependencies)) return true

  const url = `${dependencies.getOauthConfig().BASE_API_URL}/v1/environment_providers/cloud/create`
  const headers = {
    ...dependencies.getOAuthHeaders(accessToken),
    'x-organization-uuid': orgUUID,
  }

  try {
    const response = await dependencies.post(
      url,
      {
        name: 'Default',
        kind: 'anthropic_cloud',
        description: 'Default - trusted network access',
        config: {
          environment_type: 'anthropic',
          cwd: '/home/user',
          init_script: null,
          environment: {},
          languages: [
            { name: 'python', version: '3.11' },
            { name: 'node', version: '20' },
          ],
          network_config: {
            allowed_hosts: [],
            allow_default_hosts: true,
          },
        },
      },
      { headers, timeout: 15000, validateStatus: () => true },
    )
    return response.status >= 200 && response.status < 300
  } catch {
    return false
  }
}

export async function isSignedIn(): Promise<boolean> {
  try {
    await prepareApiRequest()
    return true
  } catch {
    return false
  }
}

export function getCodeWebUrl(): string {
  return `${getOauthConfig().CLAUDE_AI_ORIGIN}/code`
}
