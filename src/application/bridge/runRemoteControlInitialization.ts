export type RemoteControlInitializationOutcome<Handle> =
  | Readonly<{ type: 'cancelled' }>
  | Readonly<{ type: 'unavailable' }>
  | Readonly<{ type: 'connected'; handle: Handle }>

export type RemoteControlInitializationDependencies<Handle> = Readonly<{
  getPendingTeardown(): Promise<void> | undefined
  clearPendingTeardown(): void
  isCancelled(): boolean
  initialize(): Promise<Handle | null>
  disposeCancelledHandle(handle: Handle): void
  onWaitingForTeardown(): void
  onPendingTeardownComplete(): void
  onInitializationCancelled(handle: Handle | null): void
}>

/** Prevent teardown from racing initialization and dispose late cancelled handles. */
export async function runRemoteControlInitialization<Handle>(
  dependencies: RemoteControlInitializationDependencies<Handle>,
): Promise<RemoteControlInitializationOutcome<Handle>> {
  const pendingTeardown = dependencies.getPendingTeardown()
  if (pendingTeardown) {
    dependencies.onWaitingForTeardown()
    await pendingTeardown
    dependencies.clearPendingTeardown()
    dependencies.onPendingTeardownComplete()
  }

  if (dependencies.isCancelled()) {
    return { type: 'cancelled' }
  }

  const handle = await dependencies.initialize()
  if (!dependencies.isCancelled()) {
    return handle
      ? { type: 'connected', handle }
      : { type: 'unavailable' }
  }

  dependencies.onInitializationCancelled(handle)
  if (handle) {
    dependencies.disposeCancelledHandle(handle)
  }
  return { type: 'cancelled' }
}
