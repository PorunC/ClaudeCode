export type RemoteControlPermissionRuntime<Handle, Callbacks> = Readonly<{
  handleResponse(message: unknown): void
  createCallbacks(handle: Handle): Callbacks
}>

export type RemoteControlPermissionRuntimeFactory<Handle, Callbacks> =
  () => RemoteControlPermissionRuntime<Handle, Callbacks>
