import type {
  ExecuteWorktreeExitResult,
  PrepareWorktreeExitResult,
  WorktreeExitDecision,
} from '../../application/worktree/exitWorktree.js'
import {
  classifyWorktreeChanges,
  type WorktreeChangeSummary,
} from '../../domain/worktree/worktreeExitPolicy.js'

export type WorktreeExitSelection =
  | 'keep'
  | 'keep-with-tmux'
  | 'keep-kill-tmux'
  | 'remove'
  | 'remove-with-tmux'

export type WorktreeExitPresentationSession = {
  worktreePath: string
  worktreeBranch?: string
  tmuxSessionName?: string
}

export type WorktreeExitOption = {
  label: string
  value: WorktreeExitSelection
  description: string
}

export type WorktreeExitViewModel = {
  subtitle: string
  options: WorktreeExitOption[]
  defaultValue: WorktreeExitSelection
}

export function resolveWorktreeExitSelection(
  selection: string,
): WorktreeExitDecision | null {
  switch (selection) {
    case 'keep':
    case 'keep-with-tmux':
      return { kind: 'keep', terminateTmux: false }
    case 'keep-kill-tmux':
      return { kind: 'keep', terminateTmux: true }
    case 'remove':
    case 'remove-with-tmux':
      return { kind: 'remove', terminateTmux: true }
    default:
      return null
  }
}

function formatSubtitle(
  branchName: string | undefined,
  summary: WorktreeChangeSummary,
): string {
  switch (classifyWorktreeChanges(summary)) {
    case 'commits-and-uncommitted':
      return `You have ${summary.changedFileCount} uncommitted ${summary.changedFileCount === 1 ? 'file' : 'files'} and ${summary.commitCount} ${summary.commitCount === 1 ? 'commit' : 'commits'} on ${branchName}. All will be lost if you remove.`
    case 'uncommitted':
      return `You have ${summary.changedFileCount} uncommitted ${summary.changedFileCount === 1 ? 'file' : 'files'}. These will be lost if you remove the worktree.`
    case 'commits':
      return `You have ${summary.commitCount} ${summary.commitCount === 1 ? 'commit' : 'commits'} on ${branchName}. The branch will be deleted if you remove the worktree.`
    case 'clean':
      return 'You are working in a worktree. Keep it to continue working there, or remove it to clean up.'
  }
}

export function buildWorktreeExitViewModel(
  session: WorktreeExitPresentationSession,
  summary: WorktreeChangeSummary,
): WorktreeExitViewModel {
  const removeDescription =
    classifyWorktreeChanges(summary) === 'clean'
      ? 'Clean up the worktree directory.'
      : 'All changes and commits will be lost.'

  if (session.tmuxSessionName) {
    return {
      subtitle: formatSubtitle(session.worktreeBranch, summary),
      options: [
        {
          label: 'Keep worktree and tmux session',
          value: 'keep-with-tmux',
          description: `Stays at ${session.worktreePath}. Reattach with: tmux attach -t ${session.tmuxSessionName}`,
        },
        {
          label: 'Keep worktree, kill tmux session',
          value: 'keep-kill-tmux',
          description: `Keeps worktree at ${session.worktreePath}, terminates tmux session.`,
        },
        {
          label: 'Remove worktree and tmux session',
          value: 'remove-with-tmux',
          description: removeDescription,
        },
      ],
      defaultValue: 'keep-with-tmux',
    }
  }

  return {
    subtitle: formatSubtitle(session.worktreeBranch, summary),
    options: [
      {
        label: 'Keep worktree',
        value: 'keep',
        description: `Stays at ${session.worktreePath}`,
      },
      {
        label: 'Remove worktree',
        value: 'remove',
        description: removeDescription,
      },
    ],
    defaultValue: 'keep',
  }
}

export function formatKeptWorktreeMessage(
  session: WorktreeExitPresentationSession,
  terminateTmux: boolean,
): string {
  if (terminateTmux) {
    return `Worktree kept at ${session.worktreePath} on branch ${session.worktreeBranch}. Tmux session terminated.`
  }
  if (session.tmuxSessionName) {
    return `Worktree kept. Your work is saved at ${session.worktreePath} on branch ${session.worktreeBranch}. Reattach to tmux session with: tmux attach -t ${session.tmuxSessionName}`
  }
  return `Worktree kept. Your work is saved at ${session.worktreePath} on branch ${session.worktreeBranch}`
}

export function formatRemovedWorktreeMessage(
  session: WorktreeExitPresentationSession,
  summary: WorktreeChangeSummary,
): string {
  const tmuxNote = session.tmuxSessionName
    ? ' Tmux session terminated.'
    : ''

  switch (classifyWorktreeChanges(summary)) {
    case 'commits-and-uncommitted':
      return `Worktree removed. ${summary.commitCount} ${summary.commitCount === 1 ? 'commit' : 'commits'} and uncommitted changes were discarded.${tmuxNote}`
    case 'commits':
      return `Worktree removed. ${summary.commitCount} ${summary.commitCount === 1 ? 'commit' : 'commits'} on ${session.worktreeBranch} ${summary.commitCount === 1 ? 'was' : 'were'} discarded.${tmuxNote}`
    case 'uncommitted':
      return `Worktree removed. Uncommitted changes were discarded.${tmuxNote}`
    case 'clean':
      return `Worktree removed.${tmuxNote}`
  }
}

type CompletedWorktreeExitPreparation = Exclude<
  PrepareWorktreeExitResult,
  { kind: 'confirmation-required' }
>

export function formatWorktreeExitPreparationResult(
  result: CompletedWorktreeExitPreparation,
): string {
  return result.kind === 'removed-clean'
    ? 'Worktree removed (no changes)'
    : 'Worktree cleanup failed, exiting anyway'
}

export function formatWorktreeExitExecutionResult(
  session: WorktreeExitPresentationSession,
  summary: WorktreeChangeSummary,
  result: ExecuteWorktreeExitResult,
): string {
  switch (result.kind) {
    case 'kept':
      return formatKeptWorktreeMessage(session, result.terminateTmux)
    case 'removed':
      return formatRemovedWorktreeMessage(session, summary)
    case 'cleanup-failed':
      return 'Worktree cleanup failed, exiting anyway'
  }
}
