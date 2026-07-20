import { z } from 'zod/v4'
import type { MidSessionWorktreeExitUseCase } from '../../application/worktree/exitMidSessionWorktree.js'
import type { Tool } from '../../Tool.js'
import { buildTool, type ToolDef } from '../../Tool.js'
import { EXIT_WORKTREE_TOOL_NAME } from '../../tools/ExitWorktreeTool/constants.js'
import { getExitWorktreeToolPrompt } from '../../tools/ExitWorktreeTool/prompt.js'
import {
  renderToolResultMessage,
  renderToolUseMessage,
} from '../../tools/ExitWorktreeTool/UI.js'
import { lazySchema } from '../../utils/lazySchema.js'
import type { Output } from './exitWorktreeToolOutput.js'

const inputSchema = lazySchema(() =>
  z.strictObject({
    action: z
      .enum(['keep', 'remove'])
      .describe(
        '"keep" leaves the worktree and branch on disk; "remove" deletes both.',
      ),
    discard_changes: z
      .boolean()
      .optional()
      .describe(
        'Required true when action is "remove" and the worktree has uncommitted files or unmerged commits. The tool will refuse and list them otherwise.',
      ),
  }),
)
type InputSchema = ReturnType<typeof inputSchema>

const outputSchema = lazySchema(() =>
  z.object({
    action: z.enum(['keep', 'remove']),
    originalCwd: z.string(),
    worktreePath: z.string(),
    worktreeBranch: z.string().optional(),
    tmuxSessionName: z.string().optional(),
    discardedFiles: z.number().optional(),
    discardedCommits: z.number().optional(),
    message: z.string(),
  }),
)
type OutputSchema = ReturnType<typeof outputSchema>

export type { Output } from './exitWorktreeToolOutput.js'

/** Adapt the ExitWorktree tool contract to the mid-session exit use case. */
export function createExitWorktreeTool(
  worktreeExit: MidSessionWorktreeExitUseCase,
): Tool<InputSchema, Output> {
  return buildTool({
    name: EXIT_WORKTREE_TOOL_NAME,
    searchHint: 'exit a worktree session and return to the original directory',
    maxResultSizeChars: 100_000,
    async description() {
      return 'Exits a worktree session created by EnterWorktree and restores the original working directory'
    },
    async prompt() {
      return getExitWorktreeToolPrompt()
    },
    get inputSchema(): InputSchema {
      return inputSchema()
    },
    get outputSchema(): OutputSchema {
      return outputSchema()
    },
    userFacingName() {
      return 'Exiting worktree'
    },
    shouldDefer: true,
    isDestructive(input) {
      return input.action === 'remove'
    },
    toAutoClassifierInput(input) {
      return input.action
    },
    async validateInput(input) {
      const result = await worktreeExit.validate({
        action: input.action,
        discardChanges: input.discard_changes,
      })

      if (result.kind === 'no-active-session') {
        return {
          result: false,
          message:
            'No-op: there is no active EnterWorktree session to exit. This tool only operates on worktrees created by EnterWorktree in the current session — it will not touch worktrees created manually or in a previous session. No filesystem changes were made.',
          errorCode: 1,
        }
      }

      if (result.kind === 'state-unverifiable') {
        return {
          result: false,
          message: `Could not verify worktree state at ${result.worktreePath}. Refusing to remove without explicit confirmation. Re-invoke with discard_changes: true to proceed — or use action: "keep" to preserve the worktree.`,
          errorCode: 3,
        }
      }

      if (result.kind === 'discard-confirmation-required') {
        const parts: string[] = []
        const { changedFileCount, commitCount } = result.summary
        if (changedFileCount > 0) {
          parts.push(
            `${changedFileCount} uncommitted ${changedFileCount === 1 ? 'file' : 'files'}`,
          )
        }
        if (commitCount > 0) {
          parts.push(
            `${commitCount} ${commitCount === 1 ? 'commit' : 'commits'} on ${result.worktreeBranch ?? 'the worktree branch'}`,
          )
        }
        return {
          result: false,
          message: `Worktree has ${parts.join(' and ')}. Removing will discard this work permanently. Confirm with the user, then re-invoke with discard_changes: true — or use action: "keep" to preserve the worktree.`,
          errorCode: 2,
        }
      }

      return { result: true }
    },
    renderToolUseMessage,
    renderToolResultMessage,
    async call(input) {
      const result = await worktreeExit.execute({
        action: input.action,
        discardChanges: input.discard_changes,
      })
      const {
        originalCwd,
        worktreePath,
        worktreeBranch,
        tmuxSessionName,
      } = result.session
      const changedFiles = result.summary.changedFileCount
      const commits = result.summary.commitCount

      if (result.kind === 'kept') {
        const tmuxNote = tmuxSessionName
          ? ` Tmux session ${tmuxSessionName} is still running; reattach with: tmux attach -t ${tmuxSessionName}`
          : ''
        return {
          data: {
            action: 'keep' as const,
            originalCwd,
            worktreePath,
            worktreeBranch,
            tmuxSessionName,
            message: `Exited worktree. Your work is preserved at ${worktreePath}${worktreeBranch ? ` on branch ${worktreeBranch}` : ''}. Session is now back in ${originalCwd}.${tmuxNote}`,
          },
        }
      }

      const discardParts: string[] = []
      if (commits > 0) {
        discardParts.push(`${commits} ${commits === 1 ? 'commit' : 'commits'}`)
      }
      if (changedFiles > 0) {
        discardParts.push(
          `${changedFiles} uncommitted ${changedFiles === 1 ? 'file' : 'files'}`,
        )
      }
      const discardNote =
        discardParts.length > 0
          ? ` Discarded ${discardParts.join(' and ')}.`
          : ''
      return {
        data: {
          action: 'remove' as const,
          originalCwd,
          worktreePath,
          worktreeBranch,
          discardedFiles: changedFiles,
          discardedCommits: commits,
          message: `Exited and removed worktree at ${worktreePath}.${discardNote} Session is now back in ${originalCwd}.`,
        },
      }
    },
    mapToolResultToToolResultBlockParam({ message }, toolUseID) {
      return {
        type: 'tool_result',
        content: message,
        tool_use_id: toolUseID,
      }
    },
  } satisfies ToolDef<InputSchema, Output>)
}
