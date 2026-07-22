export type McpAuthenticateAbortController<Signal> = {
  readonly signal: Signal
  abort(): void
}

export type McpAuthenticateControlResponse =
  | { authUrl: string; requiresUserAction: true }
  | { requiresUserAction: false }

export type McpAuthenticateControlSession<Controller, Submit> = {
  getActiveFlow(serverName: string): Controller | undefined
  setActiveFlow(serverName: string, controller: Controller): void
  setCallbackSubmitter(serverName: string, submit: Submit): void
  setAuthPromise(serverName: string, promise: Promise<void>): void
  wasManualCallbackUsed(serverName: string): boolean
  clearIfActive(serverName: string, controller: Controller): void
}

export type RunMcpAuthenticateControlFlowOptions<
  Config,
  Signal,
  Controller extends McpAuthenticateAbortController<Signal>,
  Submit,
> = {
  serverName: string
  config: Config
  session: McpAuthenticateControlSession<Controller, Submit>
  createAbortController: () => Controller
  startOAuth(input: {
    serverName: string
    config: Config
    signal: Signal
    onAuthorizationUrl: (url: string) => void
    onWaitingForCallback: (submit: Submit) => void
  }): Promise<void>
  sendResponse(response: McpAuthenticateControlResponse): void
  isServerDisabled(serverName: string): boolean
  reconnect(serverName: string, config: Config): Promise<void>
  logFailure(error: unknown): void
}

export type McpAuthenticateControlFlowHandle = {
  authPromise: Promise<void>
  completionPromise: Promise<void>
}

/** Start and supervise one headless MCP OAuth control flow. */
export async function runMcpAuthenticateControlFlow<
  Config,
  Signal,
  Controller extends McpAuthenticateAbortController<Signal>,
  Submit,
>(
  options: RunMcpAuthenticateControlFlowOptions<
    Config,
    Signal,
    Controller,
    Submit
  >,
): Promise<McpAuthenticateControlFlowHandle> {
  const { serverName, config, session } = options
  session.getActiveFlow(serverName)?.abort()

  const controller = options.createAbortController()
  session.setActiveFlow(serverName, controller)

  let resolveAuthUrl!: (url: string) => void
  const authUrlPromise = new Promise<string>(resolve => {
    resolveAuthUrl = resolve
  })
  const authPromise = options.startOAuth({
    serverName,
    config,
    signal: controller.signal,
    onAuthorizationUrl: resolveAuthUrl,
    onWaitingForCallback: submit =>
      session.setCallbackSubmitter(serverName, submit),
  })

  const authUrl = await Promise.race([
    authUrlPromise,
    authPromise.then(() => null as string | null),
  ])
  options.sendResponse(
    authUrl
      ? { authUrl, requiresUserAction: true }
      : { requiresUserAction: false },
  )

  session.setAuthPromise(serverName, authPromise)
  const completionPromise = authPromise
    .then(async () => {
      if (options.isServerDisabled(serverName)) return
      if (session.wasManualCallbackUsed(serverName)) return
      await options.reconnect(serverName, config)
    })
    .catch(error => {
      options.logFailure(error)
    })
    .finally(() => {
      session.clearIfActive(serverName, controller)
    })

  return { authPromise, completionPromise }
}
