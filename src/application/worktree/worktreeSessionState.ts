import type { WorktreeSession } from '../../domain/worktree/worktreeSession.js'

export type WorktreeSessionState = {
  getCurrent(): WorktreeSession | null
  setCurrent(session: WorktreeSession | null): void
}

/** Create an isolated process-local worktree session state container. */
export function createWorktreeSessionState(
  initialSession: WorktreeSession | null = null,
): WorktreeSessionState {
  let currentSession = initialSession

  return {
    getCurrent: () => currentSession,
    setCurrent: session => {
      currentSession = session
    },
  }
}

/** Process-wide Application state; side-effect adapters receive it explicitly. */
export const worktreeSessionState = createWorktreeSessionState()

export function getCurrentWorktreeSession(): WorktreeSession | null {
  return worktreeSessionState.getCurrent()
}

/** Restore state only after the caller has validated and activated its cwd. */
export function restoreWorktreeSession(
  session: WorktreeSession | null,
): void {
  worktreeSessionState.setCurrent(session)
}
