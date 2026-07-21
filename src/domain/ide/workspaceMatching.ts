function normalizeWindowsDriveLetter(path: string): string {
  return path.replace(/^[a-zA-Z]:/, match => match.toUpperCase())
}

/** Compare resolved paths without reading the filesystem. */
export function isPathWithinIdeWorkspace(
  cwd: string,
  workspacePath: string,
  pathSeparator: string,
  normalizeDriveLetter: boolean,
): boolean {
  const normalizedCwd = normalizeDriveLetter
    ? normalizeWindowsDriveLetter(cwd)
    : cwd
  const normalizedWorkspace = normalizeDriveLetter
    ? normalizeWindowsDriveLetter(workspacePath)
    : workspacePath

  return (
    normalizedCwd === normalizedWorkspace ||
    normalizedCwd.startsWith(normalizedWorkspace + pathSeparator)
  )
}
