import { expect, test } from 'bun:test'
import {
  RedactedGithubToken,
  checkRemoteSetupLogin,
  connectRemoteSetup,
  getRemoteSetupErrorMessage,
  type RemoteSetupEvent,
  type RemoteSetupRuntime,
} from './remoteSetup.js'

function createRuntime(
  overrides: Partial<RemoteSetupRuntime> = {},
): RemoteSetupRuntime & { events: RemoteSetupEvent[]; opened: string[] } {
  const events: RemoteSetupEvent[] = []
  const opened: string[] = []
  return {
    isSignedIn: async () => true,
    getGhAuthStatus: async () => 'authenticated',
    readGithubToken: async () => new RedactedGithubToken('gh-secret'),
    importGithubToken: async () => ({
      ok: true,
      result: { github_username: 'octocat' },
    }),
    createDefaultEnvironment: async () => true,
    getCodeWebUrl: () => 'https://claude.ai/code',
    openBrowser: async url => {
      opened.push(url)
      return true
    },
    track: event => events.push(event),
    events,
    opened,
    ...overrides,
  }
}

test('remote setup login reports Claude authentication failures', async () => {
  const events: RemoteSetupEvent[] = []
  const runtime = createRuntime({
    isSignedIn: async () => false,
    track: event => events.push(event),
  })

  await expect(checkRemoteSetupLogin(runtime)).resolves.toEqual({
    status: 'not_signed_in',
  })
  expect(events).toEqual([{ type: 'result', result: 'not_signed_in' }])
  expect(runtime.opened).toEqual([])
})

test('remote setup opens alternative auth for missing GitHub credentials', async () => {
  const runtime = createRuntime({
    getGhAuthStatus: async () => 'not_installed',
  })

  await expect(checkRemoteSetupLogin(runtime)).resolves.toEqual({
    status: 'gh_not_installed',
  })
  expect(runtime.opened).toEqual([
    'https://claude.ai/code/onboarding?step=alt-auth',
  ])
  expect(runtime.events).toEqual([
    { type: 'result', result: 'gh_not_installed' },
  ])
})

test('remote setup connects, provisions best effort, and opens the web URL', async () => {
  let provisioned = 0
  const runtime = createRuntime({
    createDefaultEnvironment: async () => {
      provisioned += 1
      return false
    },
  })
  const token = new RedactedGithubToken('gh-secret')

  await expect(connectRemoteSetup(runtime, token)).resolves.toEqual({
    ok: true,
    githubUsername: 'octocat',
    url: 'https://claude.ai/code',
  })
  expect(provisioned).toBe(1)
  expect(runtime.opened).toEqual(['https://claude.ai/code'])
  expect(runtime.events).toEqual([{ type: 'result', result: 'success' }])
})

test('remote setup preserves import errors and does not open the browser', async () => {
  const runtime = createRuntime({
    importGithubToken: async () => ({
      ok: false,
      error: { kind: 'invalid_token' },
    }),
  })

  await expect(
    connectRemoteSetup(runtime, new RedactedGithubToken('gh-secret')),
  ).resolves.toEqual({ ok: false, error: { kind: 'invalid_token' } })
  expect(runtime.opened).toEqual([])
  expect(runtime.events).toEqual([
    { type: 'result', result: 'import_failed', errorKind: 'invalid_token' },
  ])
})

test('remote setup keeps the established user-facing error strings', () => {
  expect(
    getRemoteSetupErrorMessage(
      { kind: 'server', status: 503 },
      'https://claude.ai/code',
    ),
  ).toBe('Server error (503). Try again in a moment.')
  expect(
    getRemoteSetupErrorMessage({ kind: 'network' }, 'https://claude.ai/code'),
  ).toBe("Couldn't reach the server. Check your connection.")
})
