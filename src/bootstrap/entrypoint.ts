import { resolveEntrypoint } from '../application/startup/resolveEntrypoint.js'
import { isEnvTruthy } from '../utils/envUtils.js'

/** Bind entrypoint policy to the process argv and environment. */
export function initializeEntrypoint(isNonInteractive: boolean): void {
  const entrypoint = resolveEntrypoint({
    existingEntrypoint: process.env.CLAUDE_CODE_ENTRYPOINT,
    cliArgs: process.argv.slice(2),
    actionEnabled: isEnvTruthy(process.env.CLAUDE_CODE_ACTION),
    isNonInteractive,
  })
  if (entrypoint) {
    process.env.CLAUDE_CODE_ENTRYPOINT = entrypoint
  }
}
