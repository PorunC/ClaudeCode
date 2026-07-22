import { expect, test } from 'bun:test'
import { RedactedGithubToken } from '../../application/remoteSetup/remoteSetup.js'
import {
  createDefaultEnvironment,
  importGithubToken,
  type RemoteSetupClientDependencies,
} from './remoteSetupClient.js'

function createDependencies(
  overrides: Partial<RemoteSetupClientDependencies> = {},
): RemoteSetupClientDependencies {
  return {
    prepareApiRequest: async () => ({
      accessToken: 'access-token',
      orgUUID: 'org-1',
    }),
    getOauthConfig: () => ({
      BASE_API_URL: 'https://api.example.test',
      CLAUDE_AI_ORIGIN: 'https://claude.example.test',
    }),
    getOAuthHeaders: token => ({ Authorization: `Bearer ${token}` }),
    fetchEnvironments: async () => [],
    post: async () => ({ status: 200, data: { github_username: 'octocat' } }),
    isAxiosError: () => false,
    logForDebugging: () => {},
    ...overrides,
  }
}

test('remote setup client preserves authenticated token import request shape', async () => {
  let request: { url: string; body: unknown; options: unknown } | undefined
  const result = await importGithubToken(
    new RedactedGithubToken('gh-secret'),
    createDependencies({
      post: async (url, body, options) => {
        request = { url, body, options }
        return { status: 200, data: { github_username: 'octocat' } }
      },
    }),
  )

  expect(result).toEqual({ ok: true, result: { github_username: 'octocat' } })
  expect(request).toEqual({
    url: 'https://api.example.test/v1/code/github/import-token',
    body: { token: 'gh-secret' },
    options: {
      headers: {
        Authorization: 'Bearer access-token',
        'anthropic-beta': 'ccr-byoc-2025-07-29',
        'x-organization-uuid': 'org-1',
      },
      timeout: 15000,
      validateStatus: expect.any(Function),
    },
  })
})

test('remote setup client preserves HTTP status and network error mapping', async () => {
  for (const [status, error] of [
    [400, { kind: 'invalid_token' }],
    [401, { kind: 'not_signed_in' }],
    [503, { kind: 'server', status: 503 }],
  ] as const) {
    await expect(
      importGithubToken(
        new RedactedGithubToken('gh-secret'),
        createDependencies({ post: async () => ({ status }) }),
      ),
    ).resolves.toEqual({ ok: false, error })
  }

  await expect(
    importGithubToken(
      new RedactedGithubToken('gh-secret'),
      createDependencies({
        post: async () => {
          throw new Error('network')
        },
      }),
    ),
  ).resolves.toEqual({ ok: false, error: { kind: 'network' } })
})

test('default environment creation skips duplicates and keeps the exact payload', async () => {
  let request: { url: string; body: unknown; options: unknown } | undefined
  const existing = await createDefaultEnvironment(
    createDependencies({ fetchEnvironments: async () => [{ environment_id: 'env-1' }] }),
  )
  expect(existing).toBe(true)

  const created = await createDefaultEnvironment(
    createDependencies({
      post: async (url, body, options) => {
        request = { url, body, options }
        return { status: 201 }
      },
    }),
  )
  expect(created).toBe(true)
  expect(request?.url).toBe(
    'https://api.example.test/v1/environment_providers/cloud/create',
  )
  expect(request?.body).toMatchObject({
    name: 'Default',
    kind: 'anthropic_cloud',
    description: 'Default - trusted network access',
  })
  expect(request?.options).toMatchObject({
    headers: {
      Authorization: 'Bearer access-token',
      'x-organization-uuid': 'org-1',
    },
    timeout: 15000,
  })
})
