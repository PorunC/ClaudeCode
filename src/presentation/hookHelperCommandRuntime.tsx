import * as React from 'react'
import { createContext, useContext } from 'react'
import type { HookHelperCommandRuntime } from '../application/ports/hookHelperCommands.js'

const HookHelperCommandRuntimeContext =
  createContext<HookHelperCommandRuntime | null>(null)

type Props = Readonly<{
  children: React.ReactNode
  runtime: HookHelperCommandRuntime
}>

/** Supply the helper-command use cases at the interactive UI boundary. */
export function HookHelperCommandRuntimeProvider({
  children,
  runtime,
}: Props): React.ReactNode {
  return (
    <HookHelperCommandRuntimeContext.Provider value={runtime}>
      {children}
    </HookHelperCommandRuntimeContext.Provider>
  )
}

export function useHookHelperCommandRuntime(): HookHelperCommandRuntime {
  const runtime = useContext(HookHelperCommandRuntimeContext)
  if (!runtime) {
    throw new Error(
      'useHookHelperCommandRuntime must be used within a HookHelperCommandRuntimeProvider',
    )
  }
  return runtime
}
