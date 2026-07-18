import type { TeleportLocalErrorType } from '../../application/teleport/prerequisites.js'
import {
  checkIsGitClean,
  checkNeedsClaudeAiLogin,
} from '../../utils/background/remote/preconditions.js'

export type TeleportPrerequisiteProbeDependencies = {
  checkNeedsLogin(): Promise<boolean>
  checkIsGitClean(): Promise<boolean>
}

/** Read authentication and git state for the teleport prerequisite flow. */
export async function detectTeleportPrerequisiteErrors(
  dependencies: TeleportPrerequisiteProbeDependencies,
): Promise<Set<TeleportLocalErrorType>> {
  const errors = new Set<TeleportLocalErrorType>()
  const [needsLogin, isGitClean] = await Promise.all([
    dependencies.checkNeedsLogin(),
    dependencies.checkIsGitClean(),
  ])

  if (needsLogin) errors.add('needsLogin')
  if (!isGitClean) errors.add('needsGitStash')
  return errors
}

/** Probe the real OAuth and repository state. */
export function getTeleportPrerequisiteErrors(): Promise<
  Set<TeleportLocalErrorType>
> {
  return detectTeleportPrerequisiteErrors({
    checkNeedsLogin: checkNeedsClaudeAiLogin,
    checkIsGitClean,
  })
}
