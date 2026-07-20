import { describe, expect, test } from 'bun:test'
import type {
  ExecuteMidSessionWorktreeExitResult,
  MidSessionWorktreeExitInput,
  MidSessionWorktreeExitUseCase,
  ValidateMidSessionWorktreeExitResult,
} from '../../application/worktree/exitMidSessionWorktree.js'
import { createExitWorktreeTool } from './ExitWorktreeTool.js'

const session = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  worktreeBranch: 'worktree-task',
  originalHeadCommit: 'abc123',
  tmuxSessionName: 'claude-task',
}

function createUseCase(options: {
  validation?: ValidateMidSessionWorktreeExitResult
  execution?: ExecuteMidSessionWorktreeExitResult
  inputs?: MidSessionWorktreeExitInput[]
} = {}): MidSessionWorktreeExitUseCase {
  return {
    validate: async input => {
      options.inputs?.push(input)
      return options.validation ?? { kind: 'allowed' }
    },
    execute: async input => {
      options.inputs?.push(input)
      return (
        options.execution ?? {
          kind: 'kept',
          session,
          summary: { changedFileCount: 2, commitCount: 3 },
        }
      )
    },
  }
}

async function validate(
  validation: ValidateMidSessionWorktreeExitResult,
  input: { action: 'keep' | 'remove'; discard_changes?: boolean },
) {
  const tool = createExitWorktreeTool(createUseCase({ validation }))
  return tool.validateInput!(input, undefined as never)
}

async function call(
  execution: ExecuteMidSessionWorktreeExitResult,
  input: { action: 'keep' | 'remove'; discard_changes?: boolean },
) {
  const tool = createExitWorktreeTool(createUseCase({ execution }))
  return tool.call(
    input,
    undefined as never,
    undefined as never,
    undefined as never,
  )
}

describe('ExitWorktree Presentation tool', () => {
  test('preserves metadata, schemas, classifier, and result mapping', async () => {
    const tool = createExitWorktreeTool(createUseCase())

    expect(tool.name).toBe('ExitWorktree')
    expect(tool.searchHint).toBe(
      'exit a worktree session and return to the original directory',
    )
    expect(tool.maxResultSizeChars).toBe(100_000)
    expect(tool.shouldDefer).toBe(true)
    expect(tool.userFacingName(undefined)).toBe('Exiting worktree')
    expect(tool.isDestructive?.({ action: 'keep' })).toBe(false)
    expect(tool.isDestructive?.({ action: 'remove' })).toBe(true)
    expect(tool.toAutoClassifierInput({ action: 'remove' })).toBe('remove')
    expect(tool.inputSchema.safeParse({ action: 'keep' }).success).toBe(true)
    expect(
      tool.inputSchema.safeParse({ action: 'keep', unexpected: true }).success,
    ).toBe(false)
    expect(
      tool.outputSchema?.safeParse({
        action: 'remove',
        originalCwd: '/repo',
        worktreePath: '/worktree',
        discardedFiles: 0,
        discardedCommits: 0,
        message: 'done',
      }).success,
    ).toBe(true)
    expect(
      tool.mapToolResultToToolResultBlockParam(
        {
          action: 'keep',
          originalCwd: '/repo',
          worktreePath: '/worktree',
          message: 'preserved message',
        },
        'tool-use-id',
      ),
    ).toEqual({
      type: 'tool_result',
      content: 'preserved message',
      tool_use_id: 'tool-use-id',
    })
  })

  test('preserves the no-session and unverifiable validation errors', async () => {
    await expect(
      validate({ kind: 'no-active-session' }, { action: 'remove' }),
    ).resolves.toEqual({
      result: false,
      message:
        'No-op: there is no active EnterWorktree session to exit. This tool only operates on worktrees created by EnterWorktree in the current session — it will not touch worktrees created manually or in a previous session. No filesystem changes were made.',
      errorCode: 1,
    })
    await expect(
      validate(
        {
          kind: 'state-unverifiable',
          worktreePath: session.worktreePath,
        },
        { action: 'remove' },
      ),
    ).resolves.toEqual({
      result: false,
      message: `Could not verify worktree state at ${session.worktreePath}. Refusing to remove without explicit confirmation. Re-invoke with discard_changes: true to proceed — or use action: "keep" to preserve the worktree.`,
      errorCode: 3,
    })
  })

  test('preserves discard warnings, pluralization, and branch fallback', async () => {
    await expect(
      validate(
        {
          kind: 'discard-confirmation-required',
          summary: { changedFileCount: 2, commitCount: 3 },
          worktreeBranch: 'worktree-task',
        },
        { action: 'remove' },
      ),
    ).resolves.toEqual({
      result: false,
      message:
        'Worktree has 2 uncommitted files and 3 commits on worktree-task. Removing will discard this work permanently. Confirm with the user, then re-invoke with discard_changes: true — or use action: "keep" to preserve the worktree.',
      errorCode: 2,
    })
    await expect(
      validate(
        {
          kind: 'discard-confirmation-required',
          summary: { changedFileCount: 0, commitCount: 1 },
        },
        { action: 'remove' },
      ),
    ).resolves.toEqual({
      result: false,
      message:
        'Worktree has 1 commit on the worktree branch. Removing will discard this work permanently. Confirm with the user, then re-invoke with discard_changes: true — or use action: "keep" to preserve the worktree.',
      errorCode: 2,
    })
    await expect(
      validate(
        {
          kind: 'discard-confirmation-required',
          summary: { changedFileCount: 1, commitCount: 0 },
        },
        { action: 'remove' },
      ),
    ).resolves.toEqual({
      result: false,
      message:
        'Worktree has 1 uncommitted file. Removing will discard this work permanently. Confirm with the user, then re-invoke with discard_changes: true — or use action: "keep" to preserve the worktree.',
      errorCode: 2,
    })
  })

  test('maps the external discard_changes input into the use case', async () => {
    const inputs: MidSessionWorktreeExitInput[] = []
    const tool = createExitWorktreeTool(createUseCase({ inputs }))

    await expect(
      tool.validateInput!(
        { action: 'remove', discard_changes: true },
        undefined as never,
      ),
    ).resolves.toEqual({ result: true })
    await tool.call(
      { action: 'keep' },
      undefined as never,
      undefined as never,
      undefined as never,
    )

    expect(inputs).toEqual([
      { action: 'remove', discardChanges: true },
      { action: 'keep', discardChanges: undefined },
    ])
  })

  test('formats the preserved worktree result without changing fields', async () => {
    await expect(
      call(
        {
          kind: 'kept',
          session,
          summary: { changedFileCount: 2, commitCount: 3 },
        },
        { action: 'keep' },
      ),
    ).resolves.toEqual({
      data: {
        action: 'keep',
        originalCwd: '/repo',
        worktreePath: '/repo/.claude/worktrees/task',
        worktreeBranch: 'worktree-task',
        tmuxSessionName: 'claude-task',
        message:
          'Exited worktree. Your work is preserved at /repo/.claude/worktrees/task on branch worktree-task. Session is now back in /repo. Tmux session claude-task is still running; reattach with: tmux attach -t claude-task',
      },
    })
  })

  test('formats the removed worktree result and discard counts unchanged', async () => {
    await expect(
      call(
        {
          kind: 'removed',
          session: { ...session, tmuxSessionName: undefined },
          summary: { changedFileCount: 1, commitCount: 2 },
        },
        { action: 'remove', discard_changes: true },
      ),
    ).resolves.toEqual({
      data: {
        action: 'remove',
        originalCwd: '/repo',
        worktreePath: '/repo/.claude/worktrees/task',
        worktreeBranch: 'worktree-task',
        discardedFiles: 1,
        discardedCommits: 2,
        message:
          'Exited and removed worktree at /repo/.claude/worktrees/task. Discarded 2 commits and 1 uncommitted file. Session is now back in /repo.',
      },
    })
  })
})
