export type RemoteControlLifecycleDependencies<Handle, Response> = Readonly<{
  getHandle(): Handle | null
  initializeBridge(
    reportFailure: (detail: string | undefined) => void,
  ): Promise<Handle | null>
  activateHandle(handle: Handle): void
  deactivateHandle(handle: Handle): Promise<void>
  projectConnection(handle: Handle): Response
  defaultInitializationError: unknown
}>

export type RemoteControlLifecycleResponder<Response> = Readonly<{
  sendConnected(response: Response): void
  sendDisabled(): void
  sendError(error: unknown): void
}>

export type RemoteControlLifecycle<Response> = (
  enabled: boolean,
  responder: RemoteControlLifecycleResponder<Response>,
) => Promise<void>

/** Coordinate remote-control connection state over injected runtime ports. */
export function createRemoteControlLifecycle<Handle, Response>(
  dependencies: RemoteControlLifecycleDependencies<Handle, Response>,
): RemoteControlLifecycle<Response> {
  return async (enabled, responder) => {
    const currentHandle = dependencies.getHandle()

    if (enabled) {
      if (currentHandle) {
        responder.sendConnected(
          dependencies.projectConnection(currentHandle),
        )
        return
      }

      let failureDetail: string | undefined
      try {
        const handle = await dependencies.initializeBridge(detail => {
          failureDetail = detail
        })
        if (!handle) {
          responder.sendError(
            failureDetail ?? dependencies.defaultInitializationError,
          )
          return
        }

        dependencies.activateHandle(handle)
        responder.sendConnected(dependencies.projectConnection(handle))
      } catch (error) {
        responder.sendError(error)
      }
      return
    }

    if (currentHandle) {
      await dependencies.deactivateHandle(currentHandle)
    }
    responder.sendDisabled()
  }
}
