import { execa } from 'execa'
import {
  RedactedGithubToken,
  type GithubAuthStatus,
} from '../../application/remoteSetup/remoteSetup.js'
import { which } from '../../utils/which.js'

type ExecaResult = {
  exitCode?: number
  stdout?: string
}

export type GithubCliDependencies = Readonly<{
  which(command: string): Promise<string | null>
  exec(
    command: string,
    args: string[],
    options: Record<string, unknown>,
  ): Promise<ExecaResult>
}>

const defaultDependencies: GithubCliDependencies = {
  which,
  exec: (command, args, options) => execa(command, args, options),
}

/** Read GitHub CLI installation and authentication without exposing a token. */
export async function getGhAuthStatus(
  overrides: Partial<GithubCliDependencies> = {},
): Promise<GithubAuthStatus> {
  const dependencies = { ...defaultDependencies, ...overrides }
  const ghPath = await dependencies.which('gh')
  if (!ghPath) return 'not_installed'

  const { exitCode } = await dependencies.exec('gh', ['auth', 'token'], {
    stdout: 'ignore',
    stderr: 'ignore',
    timeout: 5000,
    reject: false,
  })
  return exitCode === 0 ? 'authenticated' : 'not_authenticated'
}

/** Read and immediately wrap the authenticated token. */
export async function readGithubToken(
  overrides: Partial<GithubCliDependencies> = {},
): Promise<RedactedGithubToken | null> {
  const dependencies = { ...defaultDependencies, ...overrides }
  try {
    const { stdout = '' } = await dependencies.exec('gh', ['auth', 'token'], {
      stdout: 'pipe',
      stderr: 'ignore',
      timeout: 5000,
      reject: false,
    })
    const token = stdout.trim()
    return token ? new RedactedGithubToken(token) : null
  } catch {
    return null
  }
}
