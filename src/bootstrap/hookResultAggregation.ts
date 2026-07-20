import {
  aggregateHookResults,
  type AggregatedHookResult,
  type HookOutcomeCounts,
} from '../application/hooks/aggregateHookResults.js'
import type { HookResult } from '../application/ports/agentHook.js'
import type { HookEvent } from '../entrypoints/agentSdkTypes.js'
import { createAttachmentMessage } from '../infrastructure/messages/createAttachmentMessage.js'
import type { AppState } from '../state/AppStateStore.js'
import type { HookResultMessage } from '../types/message.js'
import { logForDebugging } from '../utils/debug.js'
import { getHookDisplayText } from '../utils/hooks/hooksSettings.js'
import { getSessionHookCallback } from '../utils/hooks/sessionHooks.js'
import { all } from '../utils/generators.js'
import { logError } from '../utils/log.js'
import { getSessionId } from './state.js'
import type { MatchedHook } from './hookMatching.js'

export type AggregateMatchedHookResultsInput = {
  resultStreams: AsyncIterable<HookResult>[]
  appState: AppState | undefined
  matchingHooks: MatchedHook[]
  hookEvent: HookEvent
  hookName: string
  toolUseID: string
  matchQuery: string | undefined
}

/** Bind Hook result aggregation to message, session, and logging adapters. */
export function aggregateMatchedHookResults({
  resultStreams,
  appState,
  matchingHooks,
  hookEvent,
  hookName,
  toolUseID,
  matchQuery,
}: AggregateMatchedHookResultsInput): AsyncGenerator<
  AggregatedHookResult,
  HookOutcomeCounts
> {
  return aggregateHookResults(
    { results: all(resultStreams), hookEvent, hookName, toolUseID },
    {
      describeHook: getHookDisplayText,
      createSystemMessage(input) {
        return createAttachmentMessage({
          type: 'hook_system_message',
          ...input,
        }) as HookResultMessage
      },
      getHookSource(hook) {
        return matchingHooks.find(entry => entry.hook === hook)?.hookSource
      },
      notifySessionHook: appState
        ? result => {
            if (result.hook.type === 'callback') return
            const entry = getSessionHookCallback(
              appState,
              getSessionId(),
              hookEvent,
              matchQuery ?? '',
              result.hook,
            )
            if (entry?.onHookSuccess && result.outcome === 'success') {
              try {
                entry.onHookSuccess(result.hook, result as AggregatedHookResult)
              } catch (error) {
                logError(
                  Error('Session hook success callback failed', {
                    cause: error,
                  }),
                )
              }
            }
          }
        : undefined,
      log: logForDebugging,
    },
  )
}
