import type { BaseHookInput } from '../hooks/createBaseHookInput.js'
import type { FileSuggestionCommandInput } from '../../types/fileSuggestion.js'
import type { StatusLineCommandInput } from '../../types/statusLine.js'

/** Application-facing boundary for configured StatusLine and FileSuggestion helpers. */
export type HookHelperCommandRuntime = Readonly<{
  createBaseHookInput(): BaseHookInput
  executeStatusLineCommand(
    input: StatusLineCommandInput,
    signal?: AbortSignal,
    timeoutMs?: number,
    logResult?: boolean,
  ): Promise<string | undefined>
  executeFileSuggestionCommand(
    input: FileSuggestionCommandInput,
    signal?: AbortSignal,
    timeoutMs?: number,
  ): Promise<string[]>
}>
