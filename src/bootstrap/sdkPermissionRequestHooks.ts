import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import { createSdkPermissionRequestResolver } from '../application/hooks/resolveSdkPermissionRequest.js'
import type { SdkPermissionRequestRuntime } from '../application/ports/sdkPermissionRequest.js'
import type { ToolUseContext } from '../Tool.js'
import type { PermissionUpdate } from '../types/permissions.js'
import {
  applyPermissionUpdates,
  persistPermissionUpdates,
} from '../utils/permissions/PermissionUpdate.js'
import { permissionRequestHookRuntime } from './permissionRequestHooks.js'

const resolvePermissionRequest = createSdkPermissionRequestResolver<
  ToolUseContext,
  PermissionUpdate,
  PermissionUpdate
>({
  executePermissionRequestHooks(input): AsyncIterable<AggregatedHookResult> {
    return permissionRequestHookRuntime.executePermissionRequestHooks(input)
  },
  persistPermissionUpdates,
  updatePermissionContext(context, updates) {
    const currentAppState = context.getAppState()
    const updatedContext = applyPermissionUpdates(
      currentAppState.toolPermissionContext,
      updates,
    )
    context.setAppState(previous => {
      if (previous.toolPermissionContext === updatedContext) return previous
      return { ...previous, toolPermissionContext: updatedContext }
    })
  },
})

/** Production SDK PermissionRequest runtime composed for the headless entrypoint. */
export const sdkPermissionRequestHookRuntime: SdkPermissionRequestRuntime<
  ToolUseContext,
  PermissionUpdate
> = Object.freeze({ resolvePermissionRequest })
