import type { ChildProcessWithoutNullStreams } from 'child_process'
import {
  createCommandHookExecutor,
  type CommandHookExecutionResult,
} from '../application/hooks/executeCommandHook.js'
import type { HookEvent } from '../entrypoints/agentSdkTypes.js'
import type { PromptRequest, PromptResponse } from '../types/hooks.js'
import type { ShellCommand } from '../utils/ShellCommand.js'
import { logForDebugging } from '../utils/debug.js'
import type { HookCommand } from '../utils/settings/types.js'
import { transferHookProcessToBackground } from './hookBackgroundTransfer.js'
import { prepareHookCommandExecution } from './hookCommandPreparation.js'
import { launchHookProcess } from './hookProcess.js'
import { composeHookProcessIO } from './hookProcessIO.js'
import {
  composeHookShellCommand,
  runHookProcessLifecycle,
} from './hookProcessLifecycle.js'

type CommandHookEvent = HookEvent | 'StatusLine' | 'FileSuggestion'

const runCommandHook = createCommandHookExecutor<
  ChildProcessWithoutNullStreams,
  ShellCommand,
  PromptRequest,
  PromptResponse,
  CommandHookEvent
>({
  prepareCommand: prepareHookCommandExecution,
  launchProcess: launchHookProcess,
  composeShellCommand: composeHookShellCommand,
  composeProcessIO: composeHookProcessIO,
  transferToBackground: transferHookProcessToBackground,
  runLifecycle: runHookProcessLifecycle,
  log: logForDebugging,
  now: Date.now,
})

/**
 * Execute a command-based hook using bash or PowerShell.
 *
 * Shell resolution: hook.shell -> 'bash'. PowerShell hooks spawn pwsh
 * with -NoProfile -NonInteractive -Command and skip bash-specific prep
 * (POSIX path conversion, .sh auto-prepend, CLAUDE_CODE_SHELL_PREFIX).
 * See docs/design/ps-shell-selection.md section 5.1.
 */
export function executeCommandHook(
  hook: HookCommand & { type: 'command' },
  hookEvent: CommandHookEvent,
  hookName: string,
  jsonInput: string,
  signal: AbortSignal,
  hookId: string,
  hookIndex?: number,
  pluginRoot?: string,
  pluginId?: string,
  skillRoot?: string,
  forceSyncExecution?: boolean,
  requestPrompt?: (request: PromptRequest) => Promise<PromptResponse>,
): Promise<CommandHookExecutionResult> {
  return runCommandHook({
    hook,
    hookEvent,
    hookName,
    jsonInput,
    signal,
    hookId,
    hookIndex,
    pluginRoot,
    pluginId,
    skillRoot,
    forceSyncExecution,
    requestPrompt,
  })
}
