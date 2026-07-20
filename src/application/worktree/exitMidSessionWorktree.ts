import type { WorktreeChangeSummary } from '../../domain/worktree/worktreeExitPolicy.js'
import type { WorktreeExitSession } from './exitWorktree.js'

export type MidSessionWorktreeExitAction = 'keep' | 'remove'

export type MidSessionWorktreeExitInput = {
  action: MidSessionWorktreeExitAction
  discardChanges?: boolean
}

export type MidSessionWorktreeExitDependencies = {
  getCurrentSession(): WorktreeExitSession | null
  inspectChanges(
    session: WorktreeExitSession,
  ): Promise<WorktreeChangeSummary | null>
  getProjectRoot(): string
  getOriginalCwd(): string
  keepWorktree(): Promise<void>
  removeWorktree(): Promise<void>
  terminateTmux(sessionName: string): Promise<unknown>
  setCwd(cwd: string): void
  setOriginalCwd(cwd: string): void
  setProjectRoot(cwd: string): void
  refreshHooksConfig(): void
  clearPersistedWorktree(): void
  clearSystemPromptSections(): void
  clearMemoryFileCaches(): void
  clearPlansCache(): void
  trackExit(
    kind: MidSessionWorktreeExitAction,
    summary: WorktreeChangeSummary,
  ): void
}

export type ValidateMidSessionWorktreeExitResult =
  | { kind: 'allowed' }
  | { kind: 'no-active-session' }
  | {
      kind: 'state-unverifiable'
      worktreePath: string
    }
  | {
      kind: 'discard-confirmation-required'
      summary: WorktreeChangeSummary
      worktreeBranch?: string
    }

export type ExecuteMidSessionWorktreeExitResult = {
  kind: 'kept' | 'removed'
  session: WorktreeExitSession
  summary: WorktreeChangeSummary
}

export type MidSessionWorktreeExitUseCase = {
  validate(
    input: MidSessionWorktreeExitInput,
  ): Promise<ValidateMidSessionWorktreeExitResult>
  execute(
    input: MidSessionWorktreeExitInput,
  ): Promise<ExecuteMidSessionWorktreeExitResult>
}

function snapshotSession(
  session: WorktreeExitSession,
): WorktreeExitSession {
  return {
    originalCwd: session.originalCwd,
    worktreePath: session.worktreePath,
    worktreeBranch: session.worktreeBranch,
    originalHeadCommit: session.originalHeadCommit,
    tmuxSessionName: session.tmuxSessionName,
  }
}

function restoreSessionToOriginalCwd(
  dependencies: MidSessionWorktreeExitDependencies,
  originalCwd: string,
  restoreProjectRoot: boolean,
): void {
  dependencies.setCwd(originalCwd)
  dependencies.setOriginalCwd(originalCwd)
  if (restoreProjectRoot) {
    dependencies.setProjectRoot(originalCwd)
    dependencies.refreshHooksConfig()
  }
  dependencies.clearPersistedWorktree()
  dependencies.clearSystemPromptSections()
  dependencies.clearMemoryFileCaches()
  dependencies.clearPlansCache()
}

/** Fail closed unless a destructive mid-session removal is proven clean. */
export async function validateMidSessionWorktreeExit(
  dependencies: MidSessionWorktreeExitDependencies,
  input: MidSessionWorktreeExitInput,
): Promise<ValidateMidSessionWorktreeExitResult> {
  const session = dependencies.getCurrentSession()
  if (!session) return { kind: 'no-active-session' }

  if (input.action !== 'remove' || input.discardChanges) {
    return { kind: 'allowed' }
  }

  const summary = await dependencies.inspectChanges(session)
  if (!summary) {
    return {
      kind: 'state-unverifiable',
      worktreePath: session.worktreePath,
    }
  }

  if (summary.changedFileCount > 0 || summary.commitCount > 0) {
    return {
      kind: 'discard-confirmation-required',
      summary,
      worktreeBranch: session.worktreeBranch,
    }
  }

  return { kind: 'allowed' }
}

/** Exit an EnterWorktree session and restore all session-level state. */
export async function executeMidSessionWorktreeExit(
  dependencies: MidSessionWorktreeExitDependencies,
  input: MidSessionWorktreeExitInput,
): Promise<ExecuteMidSessionWorktreeExitResult> {
  const currentSession = dependencies.getCurrentSession()
  if (!currentSession) throw new Error('Not in a worktree session')

  const session = snapshotSession(currentSession)
  const restoreProjectRoot =
    dependencies.getProjectRoot() === dependencies.getOriginalCwd()
  const summary = (await dependencies.inspectChanges(session)) ?? {
    changedFileCount: 0,
    commitCount: 0,
  }

  if (input.action === 'keep') {
    await dependencies.keepWorktree()
    restoreSessionToOriginalCwd(
      dependencies,
      session.originalCwd,
      restoreProjectRoot,
    )
    dependencies.trackExit('keep', summary)
    return { kind: 'kept', session, summary }
  }

  if (session.tmuxSessionName) {
    await dependencies.terminateTmux(session.tmuxSessionName)
  }
  await dependencies.removeWorktree()
  restoreSessionToOriginalCwd(
    dependencies,
    session.originalCwd,
    restoreProjectRoot,
  )
  dependencies.trackExit('remove', summary)
  return { kind: 'removed', session, summary }
}

export function createMidSessionWorktreeExitUseCase(
  dependencies: MidSessionWorktreeExitDependencies,
): MidSessionWorktreeExitUseCase {
  return {
    validate: input => validateMidSessionWorktreeExit(dependencies, input),
    execute: input => executeMidSessionWorktreeExit(dependencies, input),
  }
}
