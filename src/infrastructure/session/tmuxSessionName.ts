import { basename } from 'path'

/** Derive the stable tmux session name for a repository branch. */
export function generateTmuxSessionName(
  repositoryPath: string,
  branch: string,
): string {
  return `${basename(repositoryPath)}_${branch}`.replace(/[/.]/g, '_')
}
