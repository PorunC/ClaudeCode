import { feature } from 'bun:bundle'
import {
  requestSessionExit,
  type ExitSessionDependencies,
} from '../application/session/exitSession.js'
import type { WorktreeExitUseCase } from '../application/worktree/exitWorktree.js'
import { detachTmuxClient } from '../infrastructure/session/tmuxClient.js'
import {
  getRandomGoodbyeMessage,
  runExitCommand,
} from '../presentation/commands/exit.js'
import type { LocalJSXCommandCall } from '../types/command.js'
import { isBgSession } from '../utils/concurrentSessions.js'
import { gracefulShutdown } from '../utils/gracefulShutdown.js'
import { worktreeExitUseCase } from './worktreeExit.js'

export type SessionExitRuntime = Omit<
  ExitSessionDependencies,
  'backgroundSessionsEnabled'
> & {
  isBackgroundSessionsEnabled(): boolean
  worktreeExit: WorktreeExitUseCase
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
      runtime.worktreeExit,
    )
}

const productionRuntime: SessionExitRuntime = {
  isBackgroundSessionsEnabled: () =>
    feature('BG_SESSIONS') ? true : false,
  isBackgroundSession: isBgSession,
  isWorktreeSessionActive: () =>
    worktreeExitUseCase.getCurrentSession() !== null,
  detachBackgroundClient: detachTmuxClient,
  getGoodbyeMessage: getRandomGoodbyeMessage,
  shutdown: gracefulShutdown,
  worktreeExit: worktreeExitUseCase,
}

export const call = createExitCommandCall(productionRuntime)
