import {
  createHookBackgroundTransfer,
  type HookBackgroundRegistration,
} from '../application/hooks/transferHookProcessToBackground.js'
import type {
  AsyncHookJSONOutput,
  HookEvent,
} from '../entrypoints/agentSdkTypes.js'
import { readSettledHookShellCommandOutput } from '../infrastructure/hooks/hookShellCommand.js'
import { wrapInSystemReminder } from '../domain/conversation/systemReminder.js'
import type { ShellCommand } from '../utils/ShellCommand.js'
import { registerPendingAsyncHook } from '../utils/hooks/AsyncHookRegistry.js'
import { emitHookResponse } from '../utils/hooks/hookEvents.js'
import { enqueuePendingNotification } from '../utils/messageQueueManager.js'

type BackgroundHookEvent = HookEvent | 'StatusLine' | 'FileSuggestion'
type BackgroundRegistration = HookBackgroundRegistration<
  ShellCommand,
  AsyncHookJSONOutput,
  BackgroundHookEvent
>

export const transferHookProcessToBackground = createHookBackgroundTransfer<
  ShellCommand,
  AsyncHookJSONOutput,
  BackgroundHookEvent
>({
  readSettledOutput: readSettledHookShellCommandOutput,
  registerPending(input: BackgroundRegistration) {
    registerPendingAsyncHook({
      processId: input.processId,
      hookId: input.hookId,
      shellCommand: input.process,
      asyncResponse: input.asyncResponse,
      hookEvent: input.hookEvent,
      hookName: input.hookName,
      command: input.command,
      pluginId: input.pluginId,
    })
  },
  emitResponse: emitHookResponse,
  enqueueBlockingNotification(message) {
    enqueuePendingNotification({
      value: wrapInSystemReminder(message),
      mode: 'task-notification',
    })
  },
})
