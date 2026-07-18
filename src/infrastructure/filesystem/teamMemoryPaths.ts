import { join, sep } from 'path'
import { getAutoMemPath } from '../../memdir/paths.js'

export type AutoMemoryPathReader = () => string

/** Resolve the team-memory directory under the current auto-memory root. */
export function getTeamMemPath(
  readAutoMemPath: AutoMemoryPathReader = getAutoMemPath,
): string {
  return (join(readAutoMemPath(), 'team') + sep).normalize('NFC')
}

/** Resolve the team-memory MEMORY.md entrypoint. */
export function getTeamMemEntrypoint(
  readAutoMemPath: AutoMemoryPathReader = getAutoMemPath,
): string {
  return join(readAutoMemPath(), 'team', 'MEMORY.md')
}
