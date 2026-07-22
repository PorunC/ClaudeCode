import {
  createRemoteControlFailureRuntime,
  REMOTE_CONTROL_FAILURE_DISMISS_MS,
  REMOTE_CONTROL_MAX_CONSECUTIVE_FAILURES,
  type RemoteControlFailureRuntime,
} from '../application/bridge/remoteControlFailureHandling.js'
import { createRemoteControlFailureSupervisor } from '../application/bridge/remoteControlFailureSupervisor.js'
import { createSystemMessage } from '../infrastructure/messages/createSystemMessage.js'
import type { AppState } from '../state/AppStateStore.js'
import type { Message } from '../types/message.js'
import { logForDebugging } from '../utils/debug.js'
import { errorMessage } from '../utils/errors.js'

const FUSE_HINT = 'disabled after repeated failures · restart to retry'
const UNAVAILABLE_HINT = 'check debug logs for details'

/** Compose interactive retry policy with timers, messages, and debug output. */
export const interactiveRemoteControlFailureRuntime:
  RemoteControlFailureRuntime<AppState, Message> =
  createRemoteControlFailureRuntime<AppState, Message>({
    createSupervisor: () =>
      createRemoteControlFailureSupervisor({
        maxConsecutiveFailures: REMOTE_CONTROL_MAX_CONSECUTIVE_FAILURES,
        scheduleDismiss: callback =>
          setTimeout(callback, REMOTE_CONTROL_FAILURE_DISMISS_MS),
        cancelDismiss: clearTimeout,
      }),
    fuseHint: FUSE_HINT,
    unavailableHint: UNAVAILABLE_HINT,
    formatError: errorMessage,
    createWarningMessage: message =>
      createSystemMessage(
        `Remote Control failed to connect: ${message}`,
        'warning',
      ),
    onFused(consecutiveFailures) {
      logForDebugging(
        `[bridge:repl] Hook: ${consecutiveFailures} consecutive init failures, not retrying this session`,
      )
    },
    onUnavailable(consecutiveFailures) {
      logForDebugging(
        `[bridge:repl] Init returned null (precondition or session creation failed); consecutive failures: ${consecutiveFailures}`,
      )
    },
    onThrown(message, consecutiveFailures) {
      logForDebugging(
        `[bridge:repl] Init failed: ${message}; consecutive failures: ${consecutiveFailures}`,
      )
    },
  })
