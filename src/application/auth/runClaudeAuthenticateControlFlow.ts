export type ClaudeOAuthUrls = {
  manualUrl: string
  automaticUrl: string | undefined
}

export type ClaudeOAuthService<TTokens> = {
  startOAuthFlow(
    handleUrls: (
      manualUrl: string,
      automaticUrl?: string,
    ) => Promise<void>,
    options: {
      loginWithClaudeAi: boolean
      skipBrowserOpen: true
    },
  ): Promise<TTokens>
  cleanup(): void
}

export type ClaudeOAuthActiveFlow<TService> = {
  service: TService
  flow: Promise<void>
}

export type ClaudeOAuthControlSession<TService> = {
  getActiveFlow(): ClaudeOAuthActiveFlow<TService> | null
  setActiveFlow(flow: ClaudeOAuthActiveFlow<TService>): void
  clearIfActive(service: TService): void
}

export type ClaudeAuthenticateControlOutcome =
  | ({ type: 'success' } & ClaudeOAuthUrls)
  | { type: 'error'; error: unknown }

/** Start Claude OAuth and return its URLs while supervising token install. */
export async function runClaudeAuthenticateControlFlow<
  TTokens,
  TService extends ClaudeOAuthService<TTokens>,
>(input: {
  loginWithClaudeAi: boolean | undefined
  session: ClaudeOAuthControlSession<TService>
  createService(): TService
  installTokens(tokens: TTokens): Promise<void>
  recordFlowStart(loginWithClaudeAi: boolean): void
  recordFlowSuccess(loginWithClaudeAi: boolean): void
  logFlowFailure(error: unknown): void
}): Promise<ClaudeAuthenticateControlOutcome> {
  const loginWithClaudeAi = input.loginWithClaudeAi ?? true

  input.session.getActiveFlow()?.service.cleanup()
  input.recordFlowStart(loginWithClaudeAi)

  const service = input.createService()
  let resolveUrls!: (urls: ClaudeOAuthUrls) => void
  const urls = new Promise<ClaudeOAuthUrls>(resolve => {
    resolveUrls = resolve
  })

  const flow = service
    .startOAuthFlow(
      async (manualUrl, automaticUrl) => {
        resolveUrls({ manualUrl, automaticUrl })
      },
      {
        loginWithClaudeAi,
        skipBrowserOpen: true,
      },
    )
    .then(async tokens => {
      await input.installTokens(tokens)
      input.recordFlowSuccess(loginWithClaudeAi)
    })
    .finally(() => {
      service.cleanup()
      input.session.clearIfActive(service)
    })

  input.session.setActiveFlow({ service, flow })
  // Observe rejection before awaiting URLs so an early listener failure is handled.
  void flow.catch(input.logFlowFailure)

  try {
    // A flow that settles before publishing URLs must not leave control input hung.
    const resolvedUrls = await Promise.race([
      urls,
      flow.then(() => {
        throw new Error('OAuth flow completed without producing auth URLs')
      }),
    ])
    return { type: 'success', ...resolvedUrls }
  } catch (error) {
    return { type: 'error', error }
  }
}
