/** Choose the shortest established display path for a memory file. */
export function selectMemoryDisplayPath(
  path: string,
  homeDirectory: string,
  relativeToCwd: string | null,
): string {
  const relativeToHome = path.startsWith(homeDirectory)
    ? `~${path.slice(homeDirectory.length)}`
    : null

  if (relativeToHome && relativeToCwd) {
    return relativeToHome.length <= relativeToCwd.length
      ? relativeToHome
      : relativeToCwd
  }
  return relativeToHome || relativeToCwd || path
}
