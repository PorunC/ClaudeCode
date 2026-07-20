import * as React from 'react'
import { createContext, useContext } from 'react'
import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import type { PermissionRequestHookRuntime } from '../application/ports/permissionRequestHooks.js'
import type { ToolUseContext } from '../Tool.js'
import type { PermissionUpdate } from '../types/permissions.js'

type InteractivePermissionRequestHookRuntime = PermissionRequestHookRuntime<
  ToolUseContext,
  PermissionUpdate,
  AggregatedHookResult
>

const PermissionRequestHookRuntimeContext =
  createContext<InteractivePermissionRequestHookRuntime | null>(null)

type Props = Readonly<{
  children: React.ReactNode
  runtime: InteractivePermissionRequestHookRuntime
}>

/** Supply PermissionRequest Hook execution at the interactive UI boundary. */
export function PermissionRequestHookRuntimeProvider({
  children,
  runtime,
}: Props): React.ReactNode {
  return (
    <PermissionRequestHookRuntimeContext.Provider value={runtime}>
      {children}
    </PermissionRequestHookRuntimeContext.Provider>
  )
}

export function usePermissionRequestHookRuntime(): InteractivePermissionRequestHookRuntime {
  const runtime = useContext(PermissionRequestHookRuntimeContext)
  if (!runtime) {
    throw new Error(
      'usePermissionRequestHookRuntime must be used within a PermissionRequestHookRuntimeProvider',
    )
  }
  return runtime
}

export type { InteractivePermissionRequestHookRuntime }
