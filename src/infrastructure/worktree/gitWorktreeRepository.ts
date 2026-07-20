import { mkdir } from 'fs/promises'
import { dirname } from 'path'
import { execFileNoThrowWithCwd } from '../../utils/execFileNoThrow.js'
import {
  readWorktreeHeadSha,
  resolveGitDir,
  resolveRef,
} from '../../utils/git/gitFilesystem.js'
import { getDefaultBranch, gitExe } from '../../utils/git.js'
import { getInitialSettings } from '../../utils/settings/settings.js'

type CommandOptions = {
  cwd: string
  stdin?: 'ignore'
  env?: NodeJS.ProcessEnv
}

type CommandResult = {
  code: number
  stdout: string
  stderr: string
}

export type GitWorktreeRepositorySystem = {
  readWorktreeHead(worktreePath: string): Promise<string | null>
  ensureDirectory(path: string): Promise<void>
  getEnvironment(): NodeJS.ProcessEnv
  getDefaultBranch(): Promise<string>
  resolveGitDirectory(repoRoot: string): Promise<string | null>
  resolveReference(gitDir: string, ref: string): Promise<string | null>
  execute(
    command: string,
    args: string[],
    options: CommandOptions,
  ): Promise<CommandResult>
  getGitExecutable(): string
  getSparsePaths(): string[] | undefined
}

const productionSystem: GitWorktreeRepositorySystem = {
  readWorktreeHead: readWorktreeHeadSha,
  ensureDirectory: async path => {
    await mkdir(path, { recursive: true })
  },
  getEnvironment: () => process.env,
  getDefaultBranch,
  resolveGitDirectory: resolveGitDir,
  resolveReference: resolveRef,
  execute: execFileNoThrowWithCwd,
  getGitExecutable: gitExe,
  getSparsePaths: () => getInitialSettings().worktree?.sparsePaths,
}

export type GitWorktreeCreateResult =
  | {
      worktreePath: string
      worktreeBranch: string
      headCommit: string
      existed: true
    }
  | {
      worktreePath: string
      worktreeBranch: string
      headCommit: string
      baseBranch: string
      existed: false
    }

const GIT_NO_PROMPT_ENV = {
  GIT_TERMINAL_PROMPT: '0',
  GIT_ASKPASS: '',
}

/** Create a Git worktree, or resume an existing path without fetching. */
export async function createOrResumeGitWorktree(
  repoRoot: string,
  worktreePath: string,
  worktreeBranch: string,
  options?: { prNumber?: number },
  system: GitWorktreeRepositorySystem = productionSystem,
): Promise<GitWorktreeCreateResult> {
  // The filesystem fast path avoids both fetch and subprocess startup when a
  // named worktree is resumed.
  const existingHead = await system.readWorktreeHead(worktreePath)
  if (existingHead) {
    return {
      worktreePath,
      worktreeBranch,
      headCommit: existingHead,
      existed: true,
    }
  }

  await system.ensureDirectory(dirname(worktreePath))
  const fetchEnv = { ...system.getEnvironment(), ...GIT_NO_PROMPT_ENV }

  let baseBranch: string
  let baseSha: string | null = null
  if (options?.prNumber) {
    const { code: prFetchCode, stderr: prFetchStderr } = await system.execute(
      system.getGitExecutable(),
      ['fetch', 'origin', `pull/${options.prNumber}/head`],
      { cwd: repoRoot, stdin: 'ignore', env: fetchEnv },
    )
    if (prFetchCode !== 0) {
      throw new Error(
        `Failed to fetch PR #${options.prNumber}: ${prFetchStderr.trim() || 'PR may not exist or the repository may not have a remote named "origin"'}`,
      )
    }
    baseBranch = 'FETCH_HEAD'
  } else {
    // Prefer an existing remote ref. Fetching can spend several seconds
    // scanning a large local object graph before contacting the network.
    const [defaultBranch, gitDir] = await Promise.all([
      system.getDefaultBranch(),
      system.resolveGitDirectory(repoRoot),
    ])
    const originRef = `origin/${defaultBranch}`
    const originSha = gitDir
      ? await system.resolveReference(
          gitDir,
          `refs/remotes/origin/${defaultBranch}`,
        )
      : null
    if (originSha) {
      baseBranch = originRef
      baseSha = originSha
    } else {
      const { code: fetchCode } = await system.execute(
        system.getGitExecutable(),
        ['fetch', 'origin', defaultBranch],
        { cwd: repoRoot, stdin: 'ignore', env: fetchEnv },
      )
      baseBranch = fetchCode === 0 ? originRef : 'HEAD'
    }
  }

  if (!baseSha) {
    const { stdout, code: shaCode } = await system.execute(
      system.getGitExecutable(),
      ['rev-parse', baseBranch],
      { cwd: repoRoot },
    )
    if (shaCode !== 0) {
      throw new Error(
        `Failed to resolve base branch "${baseBranch}": git rev-parse failed`,
      )
    }
    baseSha = stdout.trim()
  }

  const sparsePaths = system.getSparsePaths()
  const addArgs = ['worktree', 'add']
  if (sparsePaths?.length) {
    addArgs.push('--no-checkout')
  }
  // -B also resets an orphan branch left by a previously removed worktree.
  addArgs.push('-B', worktreeBranch, worktreePath, baseBranch)

  const { code: createCode, stderr: createStderr } = await system.execute(
    system.getGitExecutable(),
    addArgs,
    { cwd: repoRoot },
  )
  if (createCode !== 0) {
    throw new Error(`Failed to create worktree: ${createStderr}`)
  }

  if (sparsePaths?.length) {
    // A failure after --no-checkout leaves a registered but empty worktree.
    // Remove it so the next invocation cannot mistake it for a valid resume.
    const tearDown = async (message: string): Promise<never> => {
      await system.execute(
        system.getGitExecutable(),
        ['worktree', 'remove', '--force', worktreePath],
        { cwd: repoRoot },
      )
      throw new Error(message)
    }
    const { code: sparseCode, stderr: sparseError } = await system.execute(
      system.getGitExecutable(),
      ['sparse-checkout', 'set', '--cone', '--', ...sparsePaths],
      { cwd: worktreePath },
    )
    if (sparseCode !== 0) {
      await tearDown(`Failed to configure sparse-checkout: ${sparseError}`)
    }
    const { code: checkoutCode, stderr: checkoutError } =
      await system.execute(
        system.getGitExecutable(),
        ['checkout', 'HEAD'],
        { cwd: worktreePath },
      )
    if (checkoutCode !== 0) {
      await tearDown(`Failed to checkout sparse worktree: ${checkoutError}`)
    }
  }

  return {
    worktreePath,
    worktreeBranch,
    headCommit: baseSha,
    baseBranch,
    existed: false,
  }
}
