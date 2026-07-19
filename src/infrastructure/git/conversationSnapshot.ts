import type { GitContextSnapshot } from '../../domain/context/conversationContext.js'
import { execFileNoThrow } from '../../utils/execFileNoThrow.js'
import {
  getBranch,
  getDefaultBranch,
  gitExe,
} from '../../utils/git.js'

export async function readConversationGitSnapshot(): Promise<GitContextSnapshot> {
  const [branch, mainBranch, status, log, userName] = await Promise.all([
    getBranch(),
    getDefaultBranch(),
    execFileNoThrow(
      gitExe(),
      ['--no-optional-locks', 'status', '--short'],
      { preserveOutputOnError: false },
    ).then(({ stdout }) => stdout.trim()),
    execFileNoThrow(
      gitExe(),
      ['--no-optional-locks', 'log', '--oneline', '-n', '5'],
      { preserveOutputOnError: false },
    ).then(({ stdout }) => stdout.trim()),
    execFileNoThrow(gitExe(), ['config', 'user.name'], {
      preserveOutputOnError: false,
    }).then(({ stdout }) => stdout.trim()),
  ])

  return { branch, mainBranch, status, log, userName }
}
