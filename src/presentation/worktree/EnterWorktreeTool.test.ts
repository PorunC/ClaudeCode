import { describe, expect, test } from 'bun:test'
import type {
  EnterMidSessionWorktreeResult,
  MidSessionWorktreeEntryInput,
  MidSessionWorktreeEntryUseCase,
} from '../../application/worktree/enterMidSessionWorktree.js'
import { createEnterWorktreeTool } from './EnterWorktreeTool.js'

const session = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  worktreeName: 'task',
  worktreeBranch: 'worktree-task',
  originalBranch: 'main',
  originalHeadCommit: 'abc123',
  sessionId: 'session-1',
}

function createUseCase(options: {
  result?: EnterMidSessionWorktreeResult
  inputs?: MidSessionWorktreeEntryInput[]
  error?: Error
} = {}): MidSessionWorktreeEntryUseCase {
  return {
    enter: async input => {
      options.inputs?.push(input)
      if (options.error) throw options.error
      return options.result ?? { session }
    },
  }
}

async function call(
  result: EnterMidSessionWorktreeResult,
  input: { name?: string },
) {
  const tool = createEnterWorktreeTool(createUseCase({ result }))
  return tool.call(
    input,
    undefined as never,
    undefined as never,
    undefined as never,
  )
}

describe('EnterWorktree Presentation tool', () => {
  test('preserves metadata, schemas, classifier, and result mapping', async () => {
    const tool = createEnterWorktreeTool(createUseCase())

    expect(tool.name).toBe('EnterWorktree')
    expect(tool.searchHint).toBe(
      'create an isolated git worktree and switch into it',
    )
    expect(tool.maxResultSizeChars).toBe(100_000)
    expect(tool.shouldDefer).toBe(true)
    expect(tool.userFacingName(undefined)).toBe('Creating worktree')
    expect(tool.toAutoClassifierInput({})).toBe('')
    expect(tool.toAutoClassifierInput({ name: 'task' })).toBe('task')
    expect(tool.inputSchema.safeParse({ name: 'user/task' }).success).toBe(
      true,
    )
    expect(
      tool.inputSchema.safeParse({ name: 'task', unexpected: true }).success,
    ).toBe(false)
    expect(
      tool.outputSchema?.safeParse({
        worktreePath: '/worktree',
        worktreeBranch: 'worktree-task',
        message: 'created',
      }).success,
    ).toBe(true)
    expect(
      tool.mapToolResultToToolResultBlockParam(
        {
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

  test('preserves slug validation messages in the input schema', () => {
    const tool = createEnterWorktreeTool(createUseCase())
    const traversal = tool.inputSchema.safeParse({ name: '../escape' })
    const tooLong = tool.inputSchema.safeParse({ name: 'a'.repeat(65) })

    expect(traversal.success).toBe(false)
    if (!traversal.success) {
      expect(traversal.error.issues[0]?.message).toBe(
        'Invalid worktree name "../escape": must not contain "." or ".." path segments',
      )
    }
    expect(tooLong.success).toBe(false)
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(
        'Invalid worktree name: must be 64 characters or fewer (got 65)',
      )
    }
  })

  test('maps the external name into the entry use case', async () => {
    const inputs: MidSessionWorktreeEntryInput[] = []
    const tool = createEnterWorktreeTool(createUseCase({ inputs }))

    await tool.call(
      { name: 'named-task' },
      undefined as never,
      undefined as never,
      undefined as never,
    )
    await tool.call(
      {},
      undefined as never,
      undefined as never,
      undefined as never,
    )

    expect(inputs).toEqual([{ name: 'named-task' }, { name: undefined }])
  })

  test('formats git worktree output without changing fields or copy', async () => {
    await expect(call({ session }, { name: 'task' })).resolves.toEqual({
      data: {
        worktreePath: '/repo/.claude/worktrees/task',
        worktreeBranch: 'worktree-task',
        message:
          'Created worktree at /repo/.claude/worktrees/task on branch worktree-task. The session is now working in the worktree. Use ExitWorktree to leave mid-session, or exit the session to be prompted.',
      },
    })
  })

  test('formats hook-based output without adding branch text', async () => {
    await expect(
      call(
        {
          session: {
            ...session,
            worktreeBranch: undefined,
            hookBased: true,
          },
        },
        { name: 'task' },
      ),
    ).resolves.toEqual({
      data: {
        worktreePath: '/repo/.claude/worktrees/task',
        worktreeBranch: undefined,
        message:
          'Created worktree at /repo/.claude/worktrees/task. The session is now working in the worktree. Use ExitWorktree to leave mid-session, or exit the session to be prompted.',
      },
    })
  })

  test('preserves application errors without formatting them', async () => {
    const tool = createEnterWorktreeTool(
      createUseCase({ error: new Error('Already in a worktree session') }),
    )

    await expect(
      tool.call(
        { name: 'task' },
        undefined as never,
        undefined as never,
        undefined as never,
      ),
    ).rejects.toThrow('Already in a worktree session')
  })
})
