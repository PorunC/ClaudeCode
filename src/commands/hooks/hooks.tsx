import type { LocalJSXCommandCall } from '../../types/command.js'
import { lazyHooksConfigCommandRuntime } from '../../bootstrap/lazyHooksConfigCommandRuntime.js'
import { callWithRuntime } from '../../presentation/commands/hooks.js'

/** Compatibility facade for callers that import the historical module path. */
export const call: LocalJSXCommandCall = (onDone, context) =>
  callWithRuntime(
    context.options.hooksConfigCommandRuntime ??
      lazyHooksConfigCommandRuntime,
    onDone,
    context,
  )
