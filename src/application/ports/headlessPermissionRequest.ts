import type { PermissionRequestHookInput } from './permissionRequestHooks.js'

export type HeadlessPermissionRequestDecision =
  | Readonly<{
      behavior: 'allow'
      updatedInput: Record<string, unknown>
      decisionReason: Readonly<{
        type: 'hook'
        hookName: 'PermissionRequest'
      }>
    }>
  | Readonly<{
      behavior: 'deny'
      message: string
      decisionReason: Readonly<{
        type: 'hook'
        hookName: 'PermissionRequest'
        reason?: string
      }>
    }>

/** Headless permission-check boundary after Hook results are interpreted. */
export type HeadlessPermissionRequestRuntime<Context, PermissionSuggestion> =
  Readonly<{
    resolvePermissionRequest(
      input: PermissionRequestHookInput<Context, PermissionSuggestion>,
    ): Promise<HeadlessPermissionRequestDecision | undefined>
  }>

export type HeadlessPermissionRequestRuntimeLoader<
  Context,
  PermissionSuggestion,
> = () => Promise<
  HeadlessPermissionRequestRuntime<Context, PermissionSuggestion>
>
