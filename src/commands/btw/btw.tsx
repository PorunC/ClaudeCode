import type { LocalJSXCommandCall } from '../../types/command.js'
import { lazyBtwSideQuestionRuntime } from '../../bootstrap/lazyBtwSideQuestionRuntime.js'
import { callWithRuntime } from '../../presentation/commands/btw.js'

/** Compatibility facade for callers that import the historical module path. */
export const call: LocalJSXCommandCall = (onDone, context, args) =>
  callWithRuntime(
    context.options.btwSideQuestionRuntime ?? lazyBtwSideQuestionRuntime,
    onDone,
    context,
    args,
  )
