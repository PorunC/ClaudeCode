import {
  shouldAutoRemoveWorktree,
  type WorktreeChangeSummary,
} from '../../domain/worktree/worktreeExitPolicy.js'
import type { WorktreeSession } from '../../domain/worktree/worktreeSession.js'

export type WorktreeExitSession = Pick<
  WorktreeSession,
  | 'originalCwd'
  | 'worktreePath'
  | 'worktreeBranch'
  | 'originalHeadCommit'
  | 'tmuxSessionName'
>

export type WorktreeExitDecision =
  | { kind: 'keep'; terminateTmux: boolean }
  | { kind: 'remove'; terminateTmux: true }

export type WorktreeExitDependencies = {
  getCurrentSession(): WorktreeExitSession | null
  inspectChanges(
    session: WorktreeExitSession,
  ): Promise<WorktreeChangeSummary>
  keepWorktree(): Promise<void>
  removeWorktree(): Promise<void>
  terminateTmux(sessionName: string): Promise<unknown>
  finalizeExit(session: WorktreeExitSession): void
  trackExit(
    kind: WorktreeExitDecision['kind'],
    summary: WorktreeChangeSummary,
  ): void
  reportCleanupFailure(error: unknown): void
}

export type PrepareWorktreeExitInput = {
  session: WorktreeExitSession
  onAutoRemoveStarted(): void
}

export type PrepareWorktreeExitResult =
  | {
      kind: 'confirmation-required'
      summary: WorktreeChangeSummary
    }
  | { kind: 'removed-clean' }
  | { kind: 'cleanup-failed' }

export type ExecuteWorktreeExitInput = {
  session: WorktreeExitSession
  summary: WorktreeChangeSummary
  decision: WorktreeExitDecision
}

export type ExecuteWorktreeExitResult =
  | { kind: 'kept'; terminateTmux: boolean }
  | { kind: 'removed' }
  | { kind: 'cleanup-failed' }

export type WorktreeExitUseCase = {
  getCurrentSession(): WorktreeExitSession | null
  prepare(
    input: PrepareWorktreeExitInput,
  ): Promise<PrepareWorktreeExitResult>
  execute(
    input: ExecuteWorktreeExitInput,
  ): Promise<ExecuteWorktreeExitResult>
}

async function removeAndFinalize(
  dependencies: WorktreeExitDependencies,
  session: WorktreeExitSession,
): Promise<boolean> {
  try {
    await dependencies.removeWorktree()
    dependencies.finalizeExit(session)
    return true
  } catch (error) {
    dependencies.reportCleanupFailure(error)
    return false
  }
}

/** Inspect a worktree and silently remove it when no work would be lost. */
export async function prepareWorktreeExit(
  dependencies: WorktreeExitDependencies,
  input: PrepareWorktreeExitInput,
): Promise<PrepareWorktreeExitResult> {
  const summary = await dependencies.inspectChanges(input.session)

  if (!shouldAutoRemoveWorktree(summary)) {
    return { kind: 'confirmation-required', summary }
  }

  input.onAutoRemoveStarted()
  return (await removeAndFinalize(dependencies, input.session))
    ? { kind: 'removed-clean' }
    : { kind: 'cleanup-failed' }
}

/** Execute a confirmed worktree exit while preserving side-effect order. */
export async function executeWorktreeExit(
  dependencies: WorktreeExitDependencies,
  input: ExecuteWorktreeExitInput,
): Promise<ExecuteWorktreeExitResult> {
  const { decision, session, summary } = input
  dependencies.trackExit(decision.kind, summary)

  if (decision.terminateTmux && session.tmuxSessionName) {
    await dependencies.terminateTmux(session.tmuxSessionName)
  }

  if (decision.kind === 'keep') {
    await dependencies.keepWorktree()
    dependencies.finalizeExit(session)
    return { kind: 'kept', terminateTmux: decision.terminateTmux }
  }

  return (await removeAndFinalize(dependencies, session))
    ? { kind: 'removed' }
    : { kind: 'cleanup-failed' }
}

export function createWorktreeExitUseCase(
  dependencies: WorktreeExitDependencies,
): WorktreeExitUseCase {
  return {
    getCurrentSession: dependencies.getCurrentSession,
    prepare: input => prepareWorktreeExit(dependencies, input),
    execute: input => executeWorktreeExit(dependencies, input),
  }
}
