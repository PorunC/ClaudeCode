import { describe, expect, test } from 'bun:test'
import {
  createOrResumeGitWorktree,
  type GitWorktreeRepositorySystem,
} from './gitWorktreeRepository.js'

type CommandCall = {
  command: string
  args: string[]
  options: {
    cwd: string
    stdin?: 'ignore'
    env?: NodeJS.ProcessEnv
  }
}

function createSystem(
  overrides: Partial<GitWorktreeRepositorySystem> = {},
): {
  system: GitWorktreeRepositorySystem
  calls: CommandCall[]
  directories: string[]
} {
  const calls: CommandCall[] = []
  const directories: string[] = []
  const system: GitWorktreeRepositorySystem = {
    readWorktreeHead: async () => null,
    ensureDirectory: async path => {
      directories.push(path)
    },
    getEnvironment: () => ({ HOME: '/home/test' }),
    getDefaultBranch: async () => 'main',
    resolveGitDirectory: async () => '/repo/.git',
    resolveReference: async () => 'remote-sha',
    execute: async (command, args, options) => {
      calls.push({ command, args, options })
      return { code: 0, stdout: '', stderr: '' }
    },
    getGitExecutable: () => '/usr/bin/git',
    getSparsePaths: () => undefined,
    ...overrides,
  }
  return { system, calls, directories }
}

describe('Git worktree repository infrastructure', () => {
  test('resumes an existing worktree without any setup or Git command', async () => {
    const { system, calls, directories } = createSystem({
      readWorktreeHead: async () => 'existing-sha',
    })

    await expect(
      createOrResumeGitWorktree(
        '/repo',
        '/repo/.claude/worktrees/task',
        'worktree-task',
        undefined,
        system,
      ),
    ).resolves.toEqual({
      worktreePath: '/repo/.claude/worktrees/task',
      worktreeBranch: 'worktree-task',
      headCommit: 'existing-sha',
      existed: true,
    })
    expect(directories).toEqual([])
    expect(calls).toEqual([])
  })

  test('uses an existing remote ref without fetching or resolving a SHA', async () => {
    const { system, calls, directories } = createSystem()

    await expect(
      createOrResumeGitWorktree(
        '/repo',
        '/repo/.claude/worktrees/task',
        'worktree-task',
        undefined,
        system,
      ),
    ).resolves.toEqual({
      worktreePath: '/repo/.claude/worktrees/task',
      worktreeBranch: 'worktree-task',
      headCommit: 'remote-sha',
      baseBranch: 'origin/main',
      existed: false,
    })
    expect(directories).toEqual(['/repo/.claude/worktrees'])
    expect(calls).toEqual([
      {
        command: '/usr/bin/git',
        args: [
          'worktree',
          'add',
          '-B',
          'worktree-task',
          '/repo/.claude/worktrees/task',
          'origin/main',
        ],
        options: { cwd: '/repo' },
      },
    ])
  })

  test('preserves PR fetch arguments, no-prompt environment, and failure text', async () => {
    const { system, calls } = createSystem({
      getEnvironment: () => ({ HOME: '/home/test', KEEP: 'value' }),
      execute: async (command, args, options) => {
        calls.push({ command, args, options })
        return { code: 1, stdout: '', stderr: '' }
      },
    })

    await expect(
      createOrResumeGitWorktree(
        '/repo',
        '/repo/.claude/worktrees/pr-42',
        'worktree-pr-42',
        { prNumber: 42 },
        system,
      ),
    ).rejects.toThrow(
      'Failed to fetch PR #42: PR may not exist or the repository may not have a remote named "origin"',
    )
    expect(calls).toEqual([
      {
        command: '/usr/bin/git',
        args: ['fetch', 'origin', 'pull/42/head'],
        options: {
          cwd: '/repo',
          stdin: 'ignore',
          env: {
            HOME: '/home/test',
            KEEP: 'value',
            GIT_TERMINAL_PROMPT: '0',
            GIT_ASKPASS: '',
          },
        },
      },
    ])
  })

  test('falls back to HEAD when the default branch cannot be fetched', async () => {
    const { system, calls } = createSystem({
      resolveReference: async () => null,
      execute: async (command, args, options) => {
        calls.push({ command, args, options })
        if (args[0] === 'fetch') {
          return { code: 1, stdout: '', stderr: 'offline' }
        }
        if (args[0] === 'rev-parse') {
          return { code: 0, stdout: 'head-sha\n', stderr: '' }
        }
        return { code: 0, stdout: '', stderr: '' }
      },
    })

    const result = await createOrResumeGitWorktree(
      '/repo',
      '/repo/.claude/worktrees/task',
      'worktree-task',
      undefined,
      system,
    )

    expect(result).toEqual({
      worktreePath: '/repo/.claude/worktrees/task',
      worktreeBranch: 'worktree-task',
      headCommit: 'head-sha',
      baseBranch: 'HEAD',
      existed: false,
    })
    expect(calls.map(call => call.args)).toEqual([
      ['fetch', 'origin', 'main'],
      ['rev-parse', 'HEAD'],
      [
        'worktree',
        'add',
        '-B',
        'worktree-task',
        '/repo/.claude/worktrees/task',
        'HEAD',
      ],
    ])
  })

  test('removes a partially created worktree after sparse setup fails', async () => {
    const { system, calls } = createSystem({
      getSparsePaths: () => ['src', 'package.json'],
      execute: async (command, args, options) => {
        calls.push({ command, args, options })
        if (args[0] === 'sparse-checkout') {
          return { code: 1, stdout: '', stderr: 'invalid sparse paths' }
        }
        return { code: 0, stdout: '', stderr: '' }
      },
    })

    await expect(
      createOrResumeGitWorktree(
        '/repo',
        '/repo/.claude/worktrees/task',
        'worktree-task',
        undefined,
        system,
      ),
    ).rejects.toThrow(
      'Failed to configure sparse-checkout: invalid sparse paths',
    )
    expect(calls.map(call => call.args)).toEqual([
      [
        'worktree',
        'add',
        '--no-checkout',
        '-B',
        'worktree-task',
        '/repo/.claude/worktrees/task',
        'origin/main',
      ],
      [
        'sparse-checkout',
        'set',
        '--cone',
        '--',
        'src',
        'package.json',
      ],
      [
        'worktree',
        'remove',
        '--force',
        '/repo/.claude/worktrees/task',
      ],
    ])
  })
})
