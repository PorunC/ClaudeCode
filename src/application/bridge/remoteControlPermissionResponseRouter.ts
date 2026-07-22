export type RemoteControlPermissionResponseRouter<Response> = Readonly<{
  register(
    requestId: string,
    handler: (response: Response) => void,
  ): () => void
  dispatch(
    requestId: string,
    resolveResponse: () => Response | undefined,
  ): void
}>

export type RemoteControlPermissionResponseRouterDependencies = Readonly<{
  onMissingHandler(requestId: string): void
}>

/** Route each remote permission response to its one pending handler. */
export function createRemoteControlPermissionResponseRouter<Response>(
  dependencies: RemoteControlPermissionResponseRouterDependencies,
): RemoteControlPermissionResponseRouter<Response> {
  const pendingHandlers = new Map<
    string,
    (response: Response) => void
  >()

  return {
    register(requestId, handler) {
      pendingHandlers.set(requestId, handler)
      return () => {
        pendingHandlers.delete(requestId)
      }
    },
    dispatch(requestId, resolveResponse) {
      const handler = pendingHandlers.get(requestId)
      if (!handler) {
        dependencies.onMissingHandler(requestId)
        return
      }

      pendingHandlers.delete(requestId)
      const response = resolveResponse()
      if (response !== undefined) {
        handler(response)
      }
    },
  }
}
