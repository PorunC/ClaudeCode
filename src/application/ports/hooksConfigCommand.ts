/** Side effects required by the interactive /hooks configuration command. */
export type HooksConfigCommandRuntime<PermissionContext = unknown> = Readonly<{
  recordOpen(): void
  listToolNames(permissionContext: PermissionContext): string[]
}>
