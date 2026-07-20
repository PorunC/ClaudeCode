import { execFileNoThrowWithCwd } from '../../utils/execFileNoThrow.js'
import { gitExe } from '../../utils/git.js'

type GitCommandResult = {
  code: number
  stdout: string
}

export type AgentWorktreeChangeSystem = {
  executeGit(args: string[], cwd: string): Promise<GitCommandResult>
}

const productionSystem: AgentWorktreeChangeSystem = {
  executeGit: (args, cwd) =>
    execFileNoThrowWithCwd(gitExe(), args, { cwd }),
}

/**
 * Detect uncommitted changes or commits made after worktree creation.
 * Operational failures are treated as changes so cleanup fails closed.
 */
export async function hasWorktreeChanges(
  worktreePath: string,
  headCommit: string,
  system: AgentWorktreeChangeSystem = productionSystem,
): Promise<boolean> {
  const status = await system.executeGit(
    ['status', '--porcelain'],
    worktreePath,
  )
  if (status.code !== 0 || status.stdout.trim().length > 0) {
    return true
  }

  const commits = await system.executeGit(
    ['rev-list', '--count', `${headCommit}..HEAD`],
    worktreePath,
  )
  if (commits.code !== 0) return true

  return parseInt(commits.stdout.trim(), 10) > 0
}
