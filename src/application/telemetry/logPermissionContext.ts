export type PermissionContextMoment = 'summary' | 'initialization'

export type PermissionContextTelemetry = {
  moment: PermissionContextMoment
  namespace: string | null
  toolPermissionContext: string
  containerId: string | null
}

export type PermissionContextLoggingDependencies<Context> = {
  isInternalUser(): boolean
  getKubernetesNamespace(): Promise<string | null>
  serializeContext(context: Context | null): string
  getContainerId(): Promise<string | null>
  record(metadata: PermissionContextTelemetry): void
}

/** Collect and record internal permission context through explicit ports. */
export async function logPermissionContext<Context>(
  dependencies: PermissionContextLoggingDependencies<Context>,
  context: Context | null,
  moment: PermissionContextMoment,
): Promise<void> {
  if (!dependencies.isInternalUser()) return

  const namespace = await dependencies.getKubernetesNamespace()
  const serializedContext = dependencies.serializeContext(context)
  const containerId = await dependencies.getContainerId()

  dependencies.record({
    moment,
    namespace,
    toolPermissionContext: serializedContext,
    containerId,
  })
}
