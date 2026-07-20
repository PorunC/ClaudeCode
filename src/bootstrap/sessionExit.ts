import { feature } from 'bun:bundle'
import {
  requestSessionExit,
  type ExitSessionDependencies,
} from '../application/session/exitSession.js'
import { detachTmuxClient } from '../infrastructure/session/tmuxClient.js'
import {
  getRandomGoodbyeMessage,
  runExitCommand,
} from '../presentation/commands/exit.js'
import type { LocalJSXCommandCall } from '../types/command.js'
import { isBgSession } from '../utils/concurrentSessions.js'
import { gracefulShutdown } from '../utils/gracefulShutdown.js'
import { getCurrentWorktreeSession } from '../utils/worktree.js'

export type SessionExitRuntime = Omit<
  ExitSessionDependencies,
  'backgroundSessionsEnabled'
> & {
  isBackgroundSessionsEnabled(): boolean
}

/** Bind the exit Application and Presentation flows to runtime adapters. */
export function createExitCommandCall(
  runtime: SessionExitRuntime,
): LocalJSXCommandCall {
  return onDone =>
    runExitCommand(
      input =>
        requestSessionExit(
          {
            backgroundSessionsEnabled:
              runtime.isBackgroundSessionsEnabled(),
            isBackgroundSession: runtime.isBackgroundSession,
            isWorktreeSessionActive: runtime.isWorktreeSessionActive,
            detachBackgroundClient: runtime.detachBackgroundClient,
            getGoodbyeMessage: runtime.getGoodbyeMessage,
            shutdown: runtime.shutdown,
          },
          input,
        ),
      onDone,
    )
}

const productionRuntime: SessionExitRuntime = {
  isBackgroundSessionsEnabled: () =>
    feature('BG_SESSIONS') ? true : false,
  isBackgroundSession: isBgSession,
  isWorktreeSessionActive: () => getCurrentWorktreeSession() !== null,
  detachBackgroundClient: detachTmuxClient,
  getGoodbyeMessage: getRandomGoodbyeMessage,
  shutdown: gracefulShutdown,
}

export const call = createExitCommandCall(productionRuntime)
