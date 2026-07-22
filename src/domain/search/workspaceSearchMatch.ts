export type WorkspaceSearchMatch = Readonly<{
  file: string
  line: number
  text: string
}>

export function workspaceSearchMatchKey(
  match: WorkspaceSearchMatch,
): string {
  return `${match.file}:${match.line}`
}

/** Parse one `rg -n --no-heading` line without mangling Windows drives. */
export function parseWorkspaceSearchLine(
  line: string,
): WorkspaceSearchMatch | null {
  const match = /^(.*?):(\d+):(.*)$/.exec(line)
  if (!match) return null

  const [, file, lineText, text] = match
  const lineNumber = Number(lineText)
  if (!file || !Number.isFinite(lineNumber)) return null

  return {
    file,
    line: lineNumber,
    text: text ?? '',
  }
}

/** Append matches not already present, preserving batch order and its duplicates. */
export function mergeWorkspaceSearchMatches(
  current: readonly WorkspaceSearchMatch[],
  candidates: readonly WorkspaceSearchMatch[],
  limit: number,
): readonly WorkspaceSearchMatch[] {
  const seen = new Set(current.map(workspaceSearchMatchKey))
  const fresh = candidates.filter(
    candidate => !seen.has(workspaceSearchMatchKey(candidate)),
  )
  if (fresh.length === 0) return current

  const next = current.concat(fresh)
  return next.length > limit ? next.slice(0, limit) : next
}
