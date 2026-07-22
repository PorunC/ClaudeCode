export type GithubAuthStatus =
  | 'authenticated'
  | 'not_authenticated'
  | 'not_installed'

/** Keeps a GitHub token safe until the infrastructure adapter sends it. */
export class RedactedGithubToken {
  readonly #value: string

  constructor(raw: string) {
    this.#value = raw
  }

  reveal(): string {
    return this.#value
  }

  toString(): string {
    return '[REDACTED:gh-token]'
  }

  toJSON(): string {
    return '[REDACTED:gh-token]'
  }

  [Symbol.for('nodejs.util.inspect.custom')](): string {
    return '[REDACTED:gh-token]'
  }
}

export type ImportTokenResult = {
  github_username: string
}

export type ImportTokenError =
  | { kind: 'not_signed_in' }
  | { kind: 'invalid_token' }
  | { kind: 'server'; status: number }
  | { kind: 'network' }

export type RemoteSetupCheckResult =
  | { status: 'not_signed_in' }
  | { status: 'has_gh_token'; token: RedactedGithubToken }
  | { status: 'gh_not_installed' }
  | { status: 'gh_not_authenticated' }

export type RemoteSetupEvent =
  | { type: 'started' }
  | {
      type: 'result'
      result:
        | 'not_signed_in'
        | 'gh_not_installed'
        | 'gh_not_authenticated'
        | 'import_failed'
        | 'success'
        | 'cancelled'
      errorKind?: ImportTokenError['kind']
    }

export type RemoteSetupRuntime = Readonly<{
  isSignedIn(): Promise<boolean>
  getGhAuthStatus(): Promise<GithubAuthStatus>
  readGithubToken(): Promise<RedactedGithubToken | null>
  importGithubToken(
    token: RedactedGithubToken,
  ): Promise<
    | { ok: true; result: ImportTokenResult }
    | { ok: false; error: ImportTokenError }
  >
  createDefaultEnvironment(): Promise<boolean>
  getCodeWebUrl(): string
  openBrowser(url: string): Promise<boolean>
  track(event: RemoteSetupEvent): void
}>

export type RemoteSetupConnectionResult =
  | { ok: true; githubUsername: string; url: string }
  | { ok: false; error: ImportTokenError }

export function startRemoteSetup(runtime: RemoteSetupRuntime): void {
  runtime.track({ type: 'started' })
}

/** Check Claude and GitHub authentication before rendering confirmation UI. */
export async function checkRemoteSetupLogin(
  runtime: RemoteSetupRuntime,
): Promise<RemoteSetupCheckResult> {
  if (!(await runtime.isSignedIn())) {
    runtime.track({ type: 'result', result: 'not_signed_in' })
    return { status: 'not_signed_in' }
  }

  const ghStatus = await runtime.getGhAuthStatus()
  if (ghStatus === 'not_installed' || ghStatus === 'not_authenticated') {
    await openAlternativeAuth(runtime, ghStatus)
    return {
      status:
        ghStatus === 'not_installed'
          ? 'gh_not_installed'
          : 'gh_not_authenticated',
    }
  }

  const token = await runtime.readGithubToken()
  if (!token) {
    await openAlternativeAuth(runtime, 'not_authenticated')
    return { status: 'gh_not_authenticated' }
  }

  return { status: 'has_gh_token', token }
}

async function openAlternativeAuth(
  runtime: RemoteSetupRuntime,
  status: 'not_installed' | 'not_authenticated',
): Promise<void> {
  const url = `${runtime.getCodeWebUrl()}/onboarding?step=alt-auth`
  await runtime.openBrowser(url)
  runtime.track({
    type: 'result',
    result: status === 'not_installed' ? 'gh_not_installed' : 'gh_not_authenticated',
  })
}

/** Import the token, provision the default environment, and open Claude web. */
export async function connectRemoteSetup(
  runtime: RemoteSetupRuntime,
  token: RedactedGithubToken,
): Promise<RemoteSetupConnectionResult> {
  const result = await runtime.importGithubToken(token)
  if (!result.ok) {
    runtime.track({
      type: 'result',
      result: 'import_failed',
      errorKind: result.error.kind,
    })
    return result
  }

  // Environment creation is best-effort after token import succeeds.
  await runtime.createDefaultEnvironment()

  const url = runtime.getCodeWebUrl()
  await runtime.openBrowser(url)
  runtime.track({ type: 'result', result: 'success' })
  return { ok: true, githubUsername: result.result.github_username, url }
}

export function cancelRemoteSetup(runtime: RemoteSetupRuntime): void {
  runtime.track({ type: 'result', result: 'cancelled' })
}

export function getRemoteSetupErrorMessage(
  error: ImportTokenError,
  codeUrl: string,
): string {
  switch (error.kind) {
    case 'not_signed_in':
      return `Login failed. Please visit ${codeUrl} and login using the GitHub App`
    case 'invalid_token':
      return 'GitHub rejected that token. Run `gh auth login` and try again.'
    case 'server':
      return `Server error (${error.status}). Try again in a moment.`
    case 'network':
      return "Couldn't reach the server. Check your connection."
  }
}
