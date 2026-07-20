import type { PermissionRequestHookInput } from './permissionRequestHooks.js'

export type SdkPermissionRequestInput<Context, PermissionSuggestion> =
  PermissionRequestHookInput<Context, PermissionSuggestion>

export type SdkPermissionRequestDecision =
  | {
      behavior: 'allow'
      updatedInput: Record<string, unknown>
      userModified: false
      decisionReason: {
        type: 'hook'
        hookName: 'PermissionRequest'
      }
    }
  | {
      behavior: 'deny'
      message: string
      decisionReason: {
        type: 'hook'
        hookName: 'PermissionRequest'
      }
    }

/** SDK-facing use case boundary for resolving PermissionRequest Hooks. */
export type SdkPermissionRequestRuntime<Context, PermissionSuggestion> =
  Readonly<{
    resolvePermissionRequest(
      input: SdkPermissionRequestInput<Context, PermissionSuggestion>,
    ): Promise<SdkPermissionRequestDecision | undefined>
  }>
